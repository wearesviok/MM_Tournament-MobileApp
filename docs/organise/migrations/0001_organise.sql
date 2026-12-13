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
  basics                 jsonb not null,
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
