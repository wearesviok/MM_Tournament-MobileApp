-- Organise module: organisations, members, venues, tournaments (with venue snapshots), MM services, audit.
-- PostgreSQL. Statuses are checked here and enforced again in the service layer.

create table organisations (
  id                  text primary key,
  name                text not null,
  type                text not null check (type in ('club','academy','association','school','college','federation','other')),
  logo_url            text,
  sports              text[] not null default '{}',
  registration_number text not null default '',
  address_line        text not null,
  city                text not null,
  district            text not null,
  state               text not null default 'Kerala',
  pin                 char(6) not null,
  phone               text not null,
  email               text not null,
  website             text not null default '',
  rep_name            text not null,
  rep_designation     text not null,
  rep_id_type         text not null,
  rep_id_number       text not null,
  status              text not null default 'not_submitted'
                      check (status in ('not_submitted','submitted','under_review','changes_required','verified','rejected','suspended')),
  review_note         text,
  created_at          timestamptz not null default now(),
  submitted_at        timestamptz,
  verified_at         timestamptz
);
create index organisations_status_idx on organisations (status);

create table organisation_documents (
  id          text primary key,
  org_id      text not null references organisations(id) on delete cascade,
  kind        text not null check (kind in ('registration','authorisation','id_proof','other')),
  file_url    text not null,
  file_name   text not null,
  mime_type   text not null check (mime_type in ('application/pdf','image/jpeg','image/png')),
  size_bytes  integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  uploaded_at timestamptz not null default now()
);

create table organisation_members (
  org_id   text not null references organisations(id) on delete cascade,
  user_id  text not null,
  role     text not null check (role in ('owner','admin','organiser','viewer')),
  added_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index organisation_members_user_idx on organisation_members (user_id);

create table venues (
  id              text primary key,
  org_id          text not null references organisations(id) on delete cascade,
  name            text not null,
  type            text not null check (type in ('ground','stadium','indoor','complex')),
  ownership       text not null check (ownership in ('organisation','external')),
  sports          text[] not null,
  address_line    text not null,
  city            text not null,
  district        text not null,
  state           text not null,
  pin             char(6) not null,
  lat             double precision not null,
  lng             double precision not null,
  photos          jsonb not null default '[]',
  facilities      text[] not null default '{}',
  capacity        integer check (capacity >= 0),
  contact_name    text not null,
  contact_phone   text not null,
  auth_kind       text not null check (auth_kind in ('owned','lease','booking','permission')),
  auth_reference  text not null default '',
  auth_valid_until date,
  auth_document   jsonb,
  status          text not null default 'pending' check (status in ('pending','verified','rejected')),
  review_note     text,
  archived        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- An external venue needs a booking or permission reference; ownership and authorisation must agree.
  check ((ownership = 'organisation' and auth_kind in ('owned','lease'))
      or (ownership = 'external' and auth_kind in ('booking','permission') and length(auth_reference) >= 3))
);
create index venues_org_idx on venues (org_id) where not archived;
create index venues_pending_idx on venues (status) where status = 'pending';

create table tournaments (
  id                     text primary key,
  org_id                 text not null references organisations(id),
  status                 text not null default 'draft'
                         check (status in ('draft','submitted','under_review','changes_required','approved','rejected','published','suspended')),
  last_step              smallint not null default 0 check (last_step between 0 and 7),
  -- Wizard sections, stored as validated JSON (see src/organise/types.ts).
  basics                 jsonb not null,  -- name, sport, category, poster, posterSource (ai | upload), posterText {title, tagline}, description …
  format                 jsonb not null,
  schedule               jsonb not null,
  registration           jsonb not null,
  prizes                 jsonb not null,
  management             jsonb not null,
  -- Columns used for listing and filtering, kept in step with the JSON.
  name                   text not null default '',
  sport                  text not null check (sport in ('cricket','football','badminton','volleyball','pickleball')),
  start_date             date not null,
  end_date               date not null,
  reg_open               date not null,
  reg_close              date not null,
  management_model       text not null check (management_model in ('organisation','supported','mm_organised')),
  review_note            text,
  checklist              jsonb not null default '{}',
  changes_pending_review boolean not null default false,
  created_by             text not null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  submitted_at           timestamptz,
  approved_at            timestamptz,
  published_at           timestamptz,
  check (end_date >= start_date and end_date - start_date <= 60),
  check (reg_open < reg_close and reg_close < start_date)
);
create index tournaments_org_idx on tournaments (org_id, updated_at desc);
create index tournaments_review_idx on tournaments (status) where status in ('submitted','under_review') or changes_pending_review;
create index tournaments_public_idx on tournaments (sport, start_date) where status = 'published';

-- The venue as it was when picked for the tournament: later venue edits don't rewrite tournament history.
create table tournament_venues (
  tournament_id text not null references tournaments(id) on delete cascade,
  venue_id      text not null references venues(id),
  is_primary    boolean not null default false,
  snapshot      jsonb not null,
  snapshot_at   timestamptz not null default now(),
  primary key (tournament_id, venue_id)
);
create unique index tournament_venues_one_primary on tournament_venues (tournament_id) where is_primary;

create table service_requests (
  id            text primary key,
  tournament_id text not null references tournaments(id) on delete cascade,
  kind          text not null check (kind in ('service','mm_organised')),
  service_id    text not null,
  name          text not null,
  quantity      integer not null check (quantity >= 1),
  dates         date[] not null,
  location      text not null default '',
  time          text not null default '',
  notes         text not null default '',
  status        text not null default 'requested'
                check (status in ('requested','quotation_sent','accepted','confirmed','assigned','in_progress','completed','cancelled')),
  quote_amount  integer check (quote_amount > 0),
  quote_note    text,
  quote_sent_at timestamptz,
  assignee      text,
  updated_at    timestamptz not null default now(),
  check (status not in ('quotation_sent','accepted','confirmed','assigned','in_progress','completed') or quote_amount is not null or kind = 'service'),
  check (status not in ('assigned','in_progress','completed') or assignee is not null)
);
create index service_requests_open_idx on service_requests (status) where status not in ('completed','cancelled');

create table organise_audit (
  id        text primary key,
  at        timestamptz not null default now(),
  actor_id  text not null,
  actor_name text not null,
  entity    text not null check (entity in ('organisation','venue','tournament','service')),
  entity_id text not null,
  action    text not null,
  note      text,
  changes   jsonb not null default '[]'
);
create index organise_audit_entity_idx on organise_audit (entity, entity_id, at desc);

-- ---------- Phase 3–5: operations, public experience, advanced services ----------
alter table service_requests
  add column official_id   text,
  add column official_role text check (official_role in ('referee','umpire','scorer','photographer','commentator')),
  add column match_id      text;

create table officials (
  id        text primary key,
  name      text not null,
  role      text not null check (role in ('referee','umpire','scorer','photographer','commentator')),
  sports    text[] not null,
  area      text not null,
  rating    numeric(2,1) not null default 0,
  matches   integer not null default 0,
  rate      integer not null,            -- INR per day (configuration, not code)
  languages text[] not null default '{}',
  verified  boolean not null default true
);

create table entries (
  id            text primary key,
  tournament_id text not null references tournaments(id) on delete cascade,
  kind          text not null check (kind in ('team','individual')),
  name          text not null,
  captain_id    text not null,
  captain_name  text not null,
  phone         text not null,
  status        text not null default 'pending' check (status in ('pending','approved','rejected','withdrawn')),
  note          text,
  paid          boolean not null default false,
  group_letter  char(1),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- One active entry per account and one name per tournament.
create unique index entries_one_per_captain on entries (tournament_id, captain_id) where status in ('pending','approved');
create unique index entries_unique_name on entries (tournament_id, lower(name)) where status in ('pending','approved');

create table entry_players (
  entry_id text not null references entries(id) on delete cascade,
  position smallint not null,
  name     text not null,
  role     text not null default '',
  primary key (entry_id, position)
);

create table matches (
  id            text primary key,
  tournament_id text not null references tournaments(id) on delete cascade,
  code          text not null,
  stage         text not null check (stage in ('league','group','knockout')),
  group_letter  char(1),
  round         smallint not null,
  round_label   text not null,
  home_id       text references entries(id),
  away_id       text references entries(id),
  date          date not null,
  time          text not null default '',
  venue_id      text references venues(id),
  venue_name    text not null default '',
  status        text not null default 'scheduled' check (status in ('scheduled','upcoming','live','completed','postponed','cancelled')),
  score_home    integer check (score_home >= 0),
  score_away    integer check (score_away >= 0),
  overs_home    numeric(4,1),
  overs_away    numeric(4,1),
  score_detail  text,
  winner_id     text references entries(id),
  confirmed     boolean not null default false,
  summary       text not null default '',
  referee       text,
  scorer        text,
  live          jsonb,
  unique (tournament_id, code),
  check (status <> 'completed' or (score_home is not null and score_away is not null))
);
create index matches_live_idx on matches (status) where status = 'live';

-- Points tables are derived from confirmed matches (see src/organise/ops.ts); cache as a view or materialised view.

create table announcements (
  id            text primary key,
  tournament_id text not null references tournaments(id) on delete cascade,
  text          text not null,
  by_name       text not null,
  at            timestamptz not null default now()
);

create table media_items (
  id            text primary key,
  tournament_id text not null references tournaments(id) on delete cascade,
  match_id      text references matches(id) on delete set null,
  kind          text not null check (kind in ('photo','highlight','stream')),
  title         text not null,
  url           text not null,
  by_name       text not null,
  at            timestamptz not null default now()
);

create table complaints (
  id            text primary key,
  tournament_id text not null references tournaments(id) on delete cascade,
  match_id      text references matches(id) on delete set null,
  user_id       text not null,
  user_name     text not null,
  subject       text not null,
  text          text not null,
  status        text not null default 'open' check (status in ('open','in_review','resolved','dismissed')),
  resolution    text,
  at            timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (status not in ('resolved','dismissed') or resolution is not null)
);

create table notifications (
  id      text primary key,
  user_id text not null,
  at      timestamptz not null default now(),
  title   text not null,
  body    text not null default '',
  link    text,
  read    boolean not null default false
);
create index notifications_user_idx on notifications (user_id, at desc);

-- Payments: entry fees are marked paid by the organiser in this phase (entries.paid); a payments table with the
-- gateway order id, amount and status replaces it when online payment is added.

-- ---------- Organiser type: individuals and organisations, one flow from the start page ----------
-- Organisation types: 8, registration certificate optional for school, college and other.
alter table organisations drop constraint if exists organisations_type_check;
alter table organisations add constraint organisations_type_check
  check (type in ('club','academy','association','federation','school','college','event_company','other'));
alter table organisations add column rep_self boolean not null default false; -- the signed-in user registers as representative
alter table organisations alter column rep_id_type set default '';
alter table organisations alter column rep_id_number set default '';

-- The two checks MM runs on an organisation. The organisation is verified only when both are.
create table organisation_verifications (
  id          text primary key,
  org_id      text not null references organisations(id) on delete cascade,
  "check"     text not null check ("check" in ('organisation','representative')),
  status      text not null default 'pending' check (status in ('pending','in_review','verified','changes_required','rejected')),
  note        text not null default '',
  reviewer    text,
  updated_at  timestamptz not null default now(),
  unique (org_id, "check")
);
create index organisation_verifications_open_idx on organisation_verifications (status) where status in ('pending','in_review');

-- An individual organiser (not an organisation). Their tournaments are always MM Managed.
create table individual_profiles (
  id               text primary key,
  user_id          text not null unique,
  name             text not null,
  photo_url        text,
  phone            text not null,
  email            text not null default '',
  address          text not null,
  district         text not null,
  local_body       text not null,
  identity_method  text check (identity_method in ('digilocker','upload')),
  identity_status  text not null default 'none' check (identity_status in ('none','pending','verified','rejected')),
  identity_ref     text,
  identity_file    text,
  identity_at      timestamptz,
  identity_note    text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index individual_profiles_pending_idx on individual_profiles (identity_status) where identity_status = 'pending';

-- Venues and tournaments belong to an organisation, an individual profile, or (venues) Mera Maidaan.
alter table venues drop constraint if exists venues_org_id_fkey;
alter table venues add column owner_type text not null default 'org' check (owner_type in ('org','individual','mm'));
alter table venues add column courts integer check (courts > 0);
alter table tournaments drop constraint if exists tournaments_org_id_fkey;
alter table tournaments add column organiser_kind text not null default 'organisation' check (organiser_kind in ('organisation','individual'));
-- org_id holds the organisation id, or the individual profile id when organiser_kind = 'individual'.
alter table tournaments drop constraint if exists tournaments_management_model_check;
alter table tournaments add constraint tournaments_management_model_check check (management_model in ('organisation','supported','mm_organised','mm_managed'));
alter table tournaments add constraint tournaments_individual_mm_managed check (organiser_kind = 'organisation' or management_model = 'mm_managed');

-- MM Managed requests: quotation scope and validity, then the signed agreement.
alter table service_requests drop constraint if exists service_requests_kind_check;
alter table service_requests add constraint service_requests_kind_check check (kind in ('service','mm_organised','mm_managed'));
alter table service_requests add column quote_scope text;
alter table service_requests add column quote_valid_until date;
alter table service_requests add column agreement_signed_at timestamptz;
-- Never confirmed before both the quotation and the agreement are accepted.
alter table service_requests add constraint service_requests_mm_managed_agreement
  check (kind <> 'mm_managed' or status not in ('confirmed','assigned','in_progress','completed') or agreement_signed_at is not null);

-- ---------- Organiser verification in Profile + notifications ----------
-- Each notification records its event (org_submitted, org_verified, org_needs_changes, identity_verified,
-- identity_failed, tournament_check_passed, venue_check_update, quotation_sent, tournament_approved,
-- tournament_needs_changes) and the icon tone the list shows.
alter table notifications add column event text;
alter table notifications add column tone text check (tone in ('ok','wait','info','bad'));
-- Profile › "Verification updates" (push + in-app), on by default.
create table notification_prefs (
  user_id              text primary key,
  verification_updates boolean not null default true
);
-- Expo push tokens, one row per device, for the real push service.
create table push_tokens (
  token      text primary key,
  user_id    text not null,
  platform   text not null check (platform in ('ios','android')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on push_tokens (user_id);

-- ---------- Help & support ----------
create table support_requests (
  id            text primary key,
  number        text not null unique,           -- "S-1001", shown to people
  user_id       text not null,
  topic         text not null check (topic in ('general','problem','payment','tournament','account')),
  about_type    text check (about_type in ('tournament','team','match')),
  about_id      text,
  about_label   text,                           -- kept so the request reads the same after a rename
  status        text not null default 'sent' check (status in ('sent','replied','closed')),
  closed_by     text check (closed_by in ('user','support')),
  diagnostics   jsonb,                          -- 'problem' only: app version, OS, phone model, last screen
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  last_read_at  timestamptz
);
create index support_requests_user_idx on support_requests (user_id, updated_at desc);
create index support_requests_queue_idx on support_requests (status, updated_at desc);
create table support_messages (
  id          text primary key,
  request_id  text not null references support_requests(id) on delete cascade,
  sender      text not null check (sender in ('user','support')),
  body        text not null check (char_length(body) between 1 and 1000),
  attachments jsonb not null default '[]',      -- private storage keys; served as signed URLs
  created_at  timestamptz not null default now()
);
create index support_messages_request_idx on support_messages (request_id, created_at);
-- Ownership: the service layer returns only the caller's own requests (others answer 404); support staff use the admin API.
