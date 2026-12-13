-- SQUAD module: schema for the tournament backend (PostgreSQL 14+).
-- Mirrors the in-app backend (src/squad/server/store.ts). Every rule that must hold under concurrency is enforced
-- HERE, not only in the service layer: unique keys, the 5-squad limit, the 3-sport limit, capacity, one pending
-- invitation / join request per (squad, user), one active invite link per squad.
-- Users come from mm-users (the `users` table is the backend's thin local user keyed by the mm-users id).
--
-- STATUS: written for the Django backend (mm-tournaments-backend), which is not in this repository. It has not
-- been run against a database from here (no PostgreSQL on the build machine). Port it as a Django migration
-- (RunSQL for the triggers) and run the API tests there.

BEGIN;

-- ---------- configuration (seeded from src/config/squad.ts) ----------
CREATE TABLE squad_sport (
  id            text PRIMARY KEY,                   -- 'football'
  name          text NOT NULL,
  capacity_min  int  NOT NULL CHECK (capacity_min >= 1),
  capacity_max  int  NOT NULL CHECK (capacity_max >= capacity_min),
  capacity_default int NOT NULL,
  active        boolean NOT NULL DEFAULT true,
  CHECK (capacity_default BETWEEN capacity_min AND capacity_max)
);
CREATE TABLE squad_position (
  sport_id  text NOT NULL REFERENCES squad_sport(id),
  name      text NOT NULL,
  sort      int  NOT NULL DEFAULT 0,
  PRIMARY KEY (sport_id, name)
);
CREATE TABLE squad_setting (key text PRIMARY KEY, value int NOT NULL);
INSERT INTO squad_setting VALUES ('max_squads_per_user', 5), ('max_sports_per_player', 3), ('invite_ttl_days', 7);

INSERT INTO squad_sport VALUES
  ('football', 'Football', 5, 18, 16, true),
  ('cricket', 'Cricket', 11, 16, 15, true),
  ('badminton', 'Badminton', 2, 12, 6, true),
  ('volleyball', 'Volleyball', 6, 12, 10, true),
  ('pickleball', 'Pickleball', 2, 12, 6, true);
INSERT INTO squad_position (sport_id, name, sort) VALUES
  ('football', 'Goalkeeper', 1), ('football', 'Defender', 2), ('football', 'Midfielder', 3), ('football', 'Forward', 4), ('football', 'Winger', 5), ('football', 'Striker', 6),
  ('cricket', 'Batter', 1), ('cricket', 'Bowler', 2), ('cricket', 'All-rounder', 3), ('cricket', 'Wicket-keeper', 4),
  ('badminton', 'Singles', 1), ('badminton', 'Doubles', 2), ('badminton', 'Mixed doubles', 3),
  ('volleyball', 'Setter', 1), ('volleyball', 'Outside hitter', 2), ('volleyball', 'Opposite', 3), ('volleyball', 'Middle blocker', 4), ('volleyball', 'Libero', 5),
  ('pickleball', 'Singles', 1), ('pickleball', 'Doubles', 2), ('pickleball', 'Mixed doubles', 3);

-- ---------- badges (seeded from src/config/squad.ts: NAME_COLORS, AVATAR_ICONS) ----------
-- The 8 name colours a player (or a captain, for the squad) can pick. Hex, upper case.
CREATE TABLE squad_name_color (hex text PRIMARY KEY CHECK (hex ~ '^#[0-9A-F]{6}$'), name text NOT NULL, sort int NOT NULL);
INSERT INTO squad_name_color (hex, name, sort) VALUES
  ('#0B1633', 'Navy', 1), ('#2350B8', 'Royal blue', 2), ('#0F766E', 'Teal', 3), ('#C8323B', 'Red', 4),
  ('#6B3FA0', 'Purple', 5), ('#B45309', 'Amber', 6), ('#BE185D', 'Pink', 7), ('#D7FF00', 'Lime', 8);
-- Built-in avatar icons; add a row (and its image in the app) to offer more.
CREATE TABLE squad_avatar_icon (id text PRIMARY KEY, name text NOT NULL, sort int NOT NULL);
INSERT INTO squad_avatar_icon (id, name, sort) VALUES ('bolt', 'Lightning', 1), ('star', 'Star', 2), ('shield', 'Shield', 3);

-- ---------- players ----------
CREATE TABLE squad_player (
  user_id        text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state          text NOT NULL,
  district       text NOT NULL,
  city           text NOT NULL,
  availability   text NOT NULL DEFAULT 'open_to_invitations' CHECK (availability IN ('available', 'not_available', 'open_to_invitations')),
  profile_visibility text NOT NULL DEFAULT 'public' CHECK (profile_visibility IN ('public', 'members', 'private')),
  message_permission text NOT NULL DEFAULT 'everyone' CHECK (message_permission IN ('everyone', 'friends', 'nobody')),
  show_stats     boolean NOT NULL DEFAULT true,
  -- Badge: photo (stored as a 256 px square; the API accepts images under 5 MB) → built-in icon → initials on
  -- name_color. Setting a photo clears the icon and vice versa (enforced by the API; at most one is set).
  -- name_color is always kept: it is the fallback and the colour used for chat names and scorecard lines.
  -- Default for a new player: picked from the user id (stable), never Lime; the API fills it on insert.
  avatar_photo_url text,
  avatar_icon_id   text REFERENCES squad_avatar_icon(id),
  name_color       text NOT NULL REFERENCES squad_name_color(hex),
  CHECK (avatar_photo_url IS NULL OR avatar_icon_id IS NULL),
  last_active_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX squad_player_loc ON squad_player (state, district, city);

CREATE TABLE player_sport (
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sport_id   text NOT NULL REFERENCES squad_sport(id),
  position   text NOT NULL,
  skill      text NOT NULL CHECK (skill IN ('beginner', 'intermediate', 'advanced', 'professional')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sport_id),
  FOREIGN KEY (sport_id, position) REFERENCES squad_position (sport_id, name)
);

-- At most N sports per player, race-safe (per-user advisory lock).
CREATE FUNCTION player_sport_limit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n int; lim int;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('squad-user:' || NEW.user_id));
  SELECT value INTO lim FROM squad_setting WHERE key = 'max_sports_per_player';
  SELECT count(*) INTO n FROM player_sport WHERE user_id = NEW.user_id;
  IF n >= lim THEN
    RAISE EXCEPTION 'SPORT_LIMIT' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER player_sport_limit BEFORE INSERT ON player_sport FOR EACH ROW EXECUTE FUNCTION player_sport_limit();

-- ---------- squads ----------
CREATE TABLE squad (
  id                  text PRIMARY KEY,
  name                text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 30),
  logo_url            text,
  color               text NOT NULL REFERENCES squad_name_color(hex),  -- crest colour behind the initials (no logo)
  sport_id            text NOT NULL REFERENCES squad_sport(id),
  category            text NOT NULL DEFAULT 'Open' CHECK (category IN ('Open', 'Men', 'Women', 'Mixed', 'Junior', 'Veterans', 'Corporate')),
  state               text NOT NULL,
  district            text NOT NULL,
  city                text NOT NULL,
  description         text NOT NULL DEFAULT '' CHECK (char_length(description) <= 200),
  max_members         int  NOT NULL CHECK (max_members >= 1),
  visibility          text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  looking_for_players boolean NOT NULL DEFAULT true,
  recruitment         text NOT NULL DEFAULT 'open' CHECK (recruitment IN ('open', 'closed')),
  requires_approval   boolean NOT NULL DEFAULT true,
  status              text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_by          text NOT NULL REFERENCES users(id),
  conversation_id     text,                         -- group conversation in the Messages service
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  archived_at         timestamptz,
  -- private squads always need the admin: a leaked invite link can only create requests
  CHECK (visibility = 'public' OR requires_approval)
);
-- Name unique per sport + city among active squads (case-insensitive).
CREATE UNIQUE INDEX squad_name_unique ON squad (sport_id, city, lower(name)) WHERE status = 'active';
CREATE INDEX squad_explore ON squad (sport_id, state, district, city) WHERE status = 'active';

CREATE TABLE squad_required_position (
  squad_id text NOT NULL REFERENCES squad(id) ON DELETE CASCADE,
  sport_id text NOT NULL,
  position text NOT NULL,
  count    int  NOT NULL CHECK (count >= 1),
  PRIMARY KEY (squad_id, position),
  FOREIGN KEY (sport_id, position) REFERENCES squad_position (sport_id, name)
);

-- One row per (squad, user): UNIQUE, so a player can never be in a squad twice. Leaving keeps the row.
CREATE TABLE squad_member (
  squad_id  text NOT NULL REFERENCES squad(id) ON DELETE CASCADE,
  user_id   text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role      text NOT NULL CHECK (role IN ('admin', 'captain', 'vice_captain', 'player')),
  position  text,
  status    text NOT NULL CHECK (status IN ('active', 'left', 'removed')),
  source    text NOT NULL CHECK (source IN ('creator', 'invitation', 'request', 'link')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at   timestamptz,
  PRIMARY KEY (squad_id, user_id)
);
CREATE INDEX squad_member_user ON squad_member (user_id) WHERE status = 'active';
-- Exactly one admin and at most one captain among active members.
CREATE UNIQUE INDEX squad_one_admin   ON squad_member (squad_id) WHERE status = 'active' AND role = 'admin';
CREATE UNIQUE INDEX squad_one_captain ON squad_member (squad_id) WHERE status = 'active' AND role = 'captain';

-- Capacity + 5-squad limit, race-safe: lock the squad row and the user, then count.
-- Two players taking the last slot: the second waits for the first to commit, then sees the squad full.
CREATE FUNCTION squad_member_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE sq record; n int; lim int;
BEGIN
  IF NEW.status <> 'active' OR (TG_OP = 'UPDATE' AND OLD.status = 'active') THEN RETURN NEW; END IF;
  SELECT * INTO sq FROM squad WHERE id = NEW.squad_id FOR UPDATE;
  IF sq.status <> 'active' THEN RAISE EXCEPTION 'SQUAD_ARCHIVED' USING ERRCODE = 'check_violation'; END IF;
  SELECT count(*) INTO n FROM squad_member WHERE squad_id = NEW.squad_id AND status = 'active';
  IF n >= sq.max_members THEN RAISE EXCEPTION 'SQUAD_FULL' USING ERRCODE = 'check_violation'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('squad-user:' || NEW.user_id));
  SELECT value INTO lim FROM squad_setting WHERE key = 'max_squads_per_user';
  SELECT count(*) INTO n FROM squad_member m JOIN squad s ON s.id = m.squad_id
   WHERE m.user_id = NEW.user_id AND m.status = 'active' AND s.status = 'active';
  IF n >= lim THEN RAISE EXCEPTION 'SQUAD_LIMIT' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER squad_member_guard BEFORE INSERT OR UPDATE OF status ON squad_member FOR EACH ROW EXECUTE FUNCTION squad_member_guard();

-- max_members can never drop below the active member count.
CREATE FUNCTION squad_capacity_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.max_members < (SELECT count(*) FROM squad_member WHERE squad_id = NEW.id AND status = 'active') THEN
    RAISE EXCEPTION 'VALIDATION: max_members below members' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER squad_capacity_guard BEFORE UPDATE OF max_members ON squad FOR EACH ROW EXECUTE FUNCTION squad_capacity_guard();

-- ---------- consent: invitations and join requests ----------
CREATE TABLE squad_invitation (
  id           text PRIMARY KEY,
  squad_id     text NOT NULL REFERENCES squad(id) ON DELETE CASCADE,
  user_id      text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invited_by   text NOT NULL REFERENCES users(id),
  position     text,
  message      text CHECK (char_length(message) <= 200),
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'cancelled')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  responded_at timestamptz,
  CHECK (user_id <> invited_by)
);
CREATE UNIQUE INDEX squad_invitation_one_pending ON squad_invitation (squad_id, user_id) WHERE status = 'pending';
CREATE INDEX squad_invitation_inbox ON squad_invitation (user_id) WHERE status = 'pending';

CREATE TABLE squad_invite_link (
  id                text PRIMARY KEY,
  squad_id          text NOT NULL REFERENCES squad(id) ON DELETE CASCADE,
  token_hash        bytea NOT NULL UNIQUE,          -- sha256(token); the token itself is shown once and never stored
  created_by        text NOT NULL REFERENCES users(id),
  expires_at        timestamptz,                    -- NULL = no expiry
  max_uses          int CHECK (max_uses IS NULL OR max_uses >= 1),
  requires_approval boolean NOT NULL DEFAULT false,
  revoked_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX squad_invite_link_one_active ON squad_invite_link (squad_id) WHERE revoked_at IS NULL;

CREATE TABLE squad_invite_link_use (
  id         bigserial PRIMARY KEY,
  link_id    text NOT NULL REFERENCES squad_invite_link(id) ON DELETE CASCADE,
  user_id    text REFERENCES users(id) ON DELETE SET NULL,   -- NULL = opened by a guest
  action     text NOT NULL CHECK (action IN ('open', 'join', 'request', 'rejected')),
  reason     text,
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX squad_invite_link_use_link ON squad_invite_link_use (link_id, action);

CREATE TABLE squad_join_request (
  id          text PRIMARY KEY,
  squad_id    text NOT NULL REFERENCES squad(id) ON DELETE CASCADE,
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position    text,
  via         text NOT NULL CHECK (via IN ('request', 'link')),
  link_id     text REFERENCES squad_invite_link(id),
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  decided_by  text REFERENCES users(id),
  decided_at  timestamptz
);
CREATE UNIQUE INDEX squad_join_request_one_pending ON squad_join_request (squad_id, user_id) WHERE status = 'pending';

-- ---------- friends ----------
CREATE TABLE friendship (
  user_low     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_high    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_by text NOT NULL REFERENCES users(id),
  status       text NOT NULL CHECK (status IN ('pending', 'accepted')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_low, user_high),
  CHECK (user_low < user_high),
  CHECK (requested_by IN (user_low, user_high))
);

-- ---------- verified match results (from Challenges / the tournament engine) ----------
CREATE TABLE squad_match_result (
  id           text PRIMARY KEY,
  external_id  text NOT NULL UNIQUE,                -- the source challenge / match id (idempotent ingest)
  sport_id     text NOT NULL REFERENCES squad_sport(id),
  squad_id     text REFERENCES squad(id),
  opponent     text NOT NULL,
  outcome      text NOT NULL CHECK (outcome IN ('won', 'lost', 'draw')),
  score        text NOT NULL,
  status       text NOT NULL CHECK (status IN ('pending', 'verified', 'disputed', 'cancelled')),
  played_at    timestamptz NOT NULL,
  recorded_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE squad_match_lineup (
  result_id text NOT NULL REFERENCES squad_match_result(id) ON DELETE CASCADE,
  user_id   text NOT NULL REFERENCES users(id),
  PRIMARY KEY (result_id, user_id)
);

-- Stats are DERIVED from verified rows only: never stored or edited by hand. Team and player points stay apart.
CREATE VIEW squad_team_stats AS
SELECT r.squad_id,
       count(*)                                         AS matches,
       count(*) FILTER (WHERE outcome = 'won')          AS wins,
       3 * count(*) FILTER (WHERE outcome = 'won') + count(*) FILTER (WHERE outcome = 'draw') AS points,
       max(played_at)                                   AS last_result_at
  FROM squad_match_result r
 WHERE r.status = 'verified' AND r.squad_id IS NOT NULL
 GROUP BY r.squad_id;

CREATE VIEW squad_player_stats AS
SELECT l.user_id, r.sport_id,
       count(*)                                         AS matches,
       count(*) FILTER (WHERE outcome = 'won')          AS wins,
       count(*) FILTER (WHERE outcome = 'draw')         AS draws,
       count(*) FILTER (WHERE outcome = 'lost')         AS losses,
       3 * count(*) FILTER (WHERE outcome = 'won') + count(*) FILTER (WHERE outcome = 'draw') AS points,
       -- Badge tiers (gold / silver / bronze) rank a player's sports by this; computed on read, never stored.
       count(*) FILTER (WHERE played_at >= now() - interval '90 days') AS recent_matches_90d,
       max(played_at)                                   AS last_match_at
  FROM squad_match_lineup l JOIN squad_match_result r ON r.id = l.result_id
 WHERE r.status = 'verified'
 GROUP BY l.user_id, r.sport_id;

COMMIT;
