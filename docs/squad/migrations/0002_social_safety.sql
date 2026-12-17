-- My Account: follows, blocks, reports, under-18 flag, and the extra facts a result carries.
BEGIN;

-- Set from the verified date of birth by the account service. The date itself is never copied here.
ALTER TABLE squad_player ADD COLUMN is_minor boolean NOT NULL DEFAULT false;

CREATE TABLE player_follow (
  follower_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id   text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, target_id),
  CHECK (follower_id <> target_id)
);
CREATE INDEX player_follow_target ON player_follow (target_id, created_at DESC);

-- Hides both players from each other while the row exists.
CREATE TABLE player_block (
  blocker_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id  text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, target_id),
  CHECK (blocker_id <> target_id)
);
CREATE INDEX player_block_target ON player_block (target_id);

CREATE TABLE player_report (
  id          bigserial PRIMARY KEY,
  reporter_id text NOT NULL REFERENCES users(id),
  target_id   text NOT NULL REFERENCES users(id),
  reason      text NOT NULL CHECK (reason IN ('harassment', 'fake', 'cheating', 'photo', 'other')),
  note        text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (reporter_id <> target_id)
);
CREATE INDEX player_report_target ON player_report (target_id, created_at DESC);

ALTER TABLE squad_match_result
  ADD COLUMN source          text NOT NULL DEFAULT 'challenge' CHECK (source IN ('challenge', 'tournament')),
  ADD COLUMN tournament_name text,
  ADD COLUMN venue           text,
  ADD COLUMN our_name        text,
  ADD COLUMN player_of_match text REFERENCES users(id);

COMMIT;
