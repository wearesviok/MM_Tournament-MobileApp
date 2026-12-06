# Tournament Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `MeraMaidaan/mm-tournaments-backend` (a clone of mera-maidaan-backend at `6ecc7f4`) into the tournament-only backend that the Tournament mobile app calls. It trusts mm-users RS256 tokens, takes payments for registrations, runs challenges, and pushes verified match results to mm-user-profiling through an outbox.

**Architecture:**
- **Scope:** the existing `apps/sports` engine stays the only source of tournaments, fixtures and scoring. Everything that is not tournaments is deleted from this repo. `mera-maidaan-backend` itself is left untouched as the original, and `mm-sports-backend` is the Sports starting point.
- **Identity:** a thin local `User` (id = mm-users id) is created or updated by a DRF authentication class that verifies RS256 tokens.
- **Player-facing JSON** follows the mobile app's TypeScript types (`JoinTournament`, `Registration`, `Challenge`, `Match`…), so the mobile mapping stays thin. The organiser and scoring endpoints keep their existing shapes.

**Tech Stack:** Python 3.13, Django 5.2.18, DRF 3.18.3, PyJWT 2.10.1 with `cryptography` 45.*, Channels 4.3.2, Postgres 17, Redis 7.4, Django `TestCase`.

**Spec:** `mera-maidaan-backend/docs/superpowers/specs/2026-12-06-tournament-backend-and-mm-users-design.md` (§5.2, §6, §7, §8, §9, owner decisions 7–10).
**Contracts:** `mera-maidaan-backend/docs/superpowers/plans/2026-12-06-00-contracts.md` is the source of truth for env names, token claims, outbox, profiling payloads and demo user ids. Style follows plan 01.

**Repo:** every path below is relative to `c:\Users\visha\OneDrive\Desktop\MeraMaidaan\mm-tournaments-backend` (branch `main`). Every command runs there. The test command is `python manage.py test apps`.

## Global Constraints

- **Response envelope:**
  - success `{"data": ...}`; error `{"error":{"code","message","fields"?}}`;
  - camelCase keys, no trailing slash, everything under `/v1` except `/health`;
  - error codes are UPPER_SNAKE, like the existing ones (`REGISTRATION_CLOSED`, `CONFLICT`).
- **Tokens:** RS256 only, `iss=mm-users`, `aud=mm-apps`, `token_type=access`, a `kid` header.
  - **Env:** `MM_USERS_ISSUER`, `MM_USERS_AUDIENCE`, `MM_USERS_JWKS_URL` (default `http://localhost:8001/.well-known/jwks.json`) and `MM_USERS_PUBLIC_KEY` (PEM; when set it wins over JWKS).
  - **No network calls to mm-users in tests.**
- **Service env:**
  - `PROFILING_URL=http://localhost:3000`, `PROFILING_API_KEY=mm-tournament-dev-key`;
  - `MM_USERS_URL=http://localhost:8001`, `MM_USERS_API_KEY=mm-tournament-users-dev-key`.
- **Money:**
  - Models store integer paise.
  - **Player-facing shapes** (`JoinTournament`, `Quote`, `Registration`, `UpcomingEntry`, `CompletedEntry`, `HomeStats`) use **integer rupees**, as in the TS types.
  - **Organiser shapes** keep the existing `{amount, currency}` paise objects.
- **Fees:**
  - platform fee `PLATFORM_FEE_PAISE`, default `5000` (₹50);
  - unpaid hold `REGISTRATION_HOLD_MINUTES=15`;
  - waitlist offer window `WAITLIST_OFFER_HOURS=2`;
  - refund cutoff `REFUND_CUTOFF_HOURS=48`.
- **Registration statuses**, copied verbatim from the spec: `payment_pending`, `confirmed`, `squad-short`, `partner-pending`, `waitlisted`, `rejected`, `cancelled`.
- **Sport ids:**
  - `Tournament.sport`, `Team.sport`, `Challenge.sport` and the profiling payload use canonical catalogue ids (`SPORTS_CATALOG` in `MM_Tournament-MobileApp/src/data/sportsCatalog.ts`, e.g. `table-tennis`).
  - `Match.sport` and `Match.rules` use engine ids (`table_tennis`).
- **Outbox:** exactly the contracts' `OutboxMessage`, `enqueue`, `deliver_due`, `handler` and `run_outbox`. Topic `profiling.match_result`, dedupe key `match:<match_id>`, at most 12 attempts, backoff `min(2**attempts * 30 s, 6 h)`.
- **Ports:** API 8000, Postgres host port **5434** (database `mm_tournaments`), Redis `redis://localhost:6379/1`.
- **Mobile contract:** plan 04 (`2026-12-06-04-mobile.md`) is the consumer. Field names, query keys, the `paymentOrder` shape, the confirm body and the challenge flags follow it exactly.
- **Prod start checks** run when `APP_ENV=prod`, each raising `ImproperlyConfigured`.
- **Commits** only when the owner has approved committing for this run. Otherwise skip the commit steps.

## Review Focus

1. **Two players racing for the last slot** must give exactly one `payment_pending` and one `waitlisted`, never two holds. An expired hold must not count against capacity, even before the sweeper runs. Tests go in Task 10 (race) and Task 11 (expired hold).
2. **A payment that is confirmed after the hold was already swept** must not create an entrant over capacity. The player gets a full refund and `409 HOLD_EXPIRED`. The test goes in Task 11.
3. **A verified match with no winner** (abandoned, or a cricket match ended early with no result) must not crash verify.
   - If it was never sent to profiling, nothing is sent.
   - If it was sent, profiling gets a `VOID` PATCH.

   The test goes in Task 15.
4. **A disputed challenge** must never appear in search or in a third player's lists, and `GET /challenges/{id}` returns 404 to them. The test goes in Task 14.
5. **A free tournament** (no entry fee) charges no platform fee, creates no payment order, and confirms straight away. Its response has `paymentOrder: null` with `registration.status == "confirmed"`; plan 04 must read the status, not only the null order. The test goes in Task 10.

---

### Task 1: Trim the repo to tournaments (identity stays as is for now)

**Files:**
- Delete:
  - `apps/{messaging,wallet,bookings,community,training,activities}`;
  - `apps/core/management/commands/{seed_demo.py,_demo_sports.py}`;
  - `API_REQUIREMENTS.md`, `CHANGES.md`, `docs/CONNECTIONS.md`.
- Create:
  - `apps/home/{__init__,apps,models,admin,views,areas,tests}.py`;
  - `apps/home/migrations/0001_initial.py` (generated).
- Modify:
  - `config/settings.py`:
    - `INSTALLED_APPS` drops the six apps and adds `apps.home`;
    - drop their `ENUM_NAME_OVERRIDES` entries and tags;
    - drop `DISCOVER_*`, `REVERSE_GEOCODE_MAX_KM`.
  - `config/api_urls.py`: the route list in "Routes after Task 1" below.
  - `apps/sports/models.py`: add `TournamentFavourite`.
  - `apps/sports/services.py` (`Viewer.of` reads `TournamentFavourite`).
  - `apps/sports/views.py`:
    - drop the `apps.activities` imports;
    - inline `FavouriteStateSerializer` as `{id, isFavourite}`.
  - `apps/payments/services.py`: remove the `venue_booking` handler.
  - `apps/core/tests.py`: `test_health_ignores_host…` uses `/v1/tournaments`; delete `test_locations`.

**Interfaces:**
- Produces:
  - **`apps.home.models.Promo`.** Same id prefix `prm`. Fields that match the mobile `HomePromo`:
    - `kind` (`event|product|offer`), `brand`, `sponsored` (bool), `title`, `subtitle`, `cta`;
    - `photo` (`trophy|football|badminton|pickleball|cricket`), `colors` JSON;
    - `price`, `unit`, `was`, `badge`, `code`, `fact` (all blank-able);
    - `tournament` FK nullable `CASCADE`;
    - `area` (blank = every area), `starts_at`, `ends_at`, `is_active`, `sort_order`.
    - There is no `city` FK, which removes the `locations` dependency.
  - **`apps.sports.models.TournamentFavourite`:** `(user FK, tournament FK, created_at)`, unique `(user, tournament)`.
  - **`apps.home.areas.AREA_CENTRES`:** a dict copied exactly from `MM_Tournament-MobileApp/src/services/tournaments.ts` `AREA_CENTRES` (10 areas, with their lat/lng).
- **Routes after Task 1:**
  - **Kept:** every `auth/*` and `me`/`me/profile` route (removed in Task 2); `interests`, `me/interests`, `locations/*`, `me/location` (removed in Task 2); `home`; `me/favourites/tournaments/<id>`; `me/notifications`, `me/notifications/read`, `me/devices`; every section 10 route, then every section 12 route; `payments/razorpay/webhook`.
  - **Removed now:** every route from activities, bookings, community, messaging, wallet and training; `payments/razorpay/verify`; `payments/split`.
  - **`GET /home`:** a placeholder that returns `{"promos": [...]}` using the new `Promo` shape. Task 7 finishes it.

- [ ] **Step 1: Failing tests** in `apps/home/tests.py`:
  - `test_home_lists_active_promos_for_area`: two promos, one with `area="Kakkanad"` and one with `area=""`. `GET /v1/home?area=Kaloor` returns only the area-less one. Its keys include `kind`, `brand`, `colors` and `tournamentId`.
  - `test_tournament_favourite_roundtrip`: `PUT` then `DELETE /v1/me/favourites/tournaments/<id>` → `{"id": id, "isFavourite": True}`, then `False`, and the `TournamentFavourite` count goes 1 → 0.
- [ ] **Step 2:** Run `python manage.py test apps.home`. **Expected:** FAIL, because `apps.home` does not exist.
- [ ] **Step 3:** Delete the apps, create `apps/home`, and edit settings, urls and sports as listed. Then run `python manage.py makemigrations home sports`.

  **Expected:** `home/0001_initial` and `sports/0002_tournamentfavourite` are created. They are temporary; Task 2 resets them.
- [ ] **Step 4:** Run `python manage.py test apps`, then `ruff check .`. **Expected:** both pass. Accounts, interests and locations tests still run, because identity is unchanged until Task 2.
- [ ] **Step 5:** Commit: "Trim backend to tournaments; Promo moves to apps.home".

### Task 2: Thin local user, RS256 auth class, and a fresh migration baseline

**Files:**
- Delete:
  - `apps/accounts/{otp,sms,tokens,serializers,views,tests}.py`;
  - `apps/interests/`, `apps/locations/`;
  - `apps/core/management/commands/seed_catalog.py`;
  - **every** file in `apps/{accounts,sports,payments,notifications,home}/migrations/` except `__init__.py`.
- Create: `apps/accounts/authentication.py`, `apps/accounts/test_auth.py`.
- Rewrite: `apps/accounts/models.py`, `apps/accounts/admin.py`, `apps/core/testing.py`.
- Modify:
  - `config/settings.py`:
    - drop `rest_framework_simplejwt.token_blacklist`, `SIMPLE_JWT`, the OTP/SMS/MSG91 settings, the S3 storage block, `AVATAR_MAX_BYTES`, `MIN_USER_AGE`, `DEFAULT_CITY_ID`;
    - `DEFAULT_AUTHENTICATION_CLASSES = ["apps.accounts.authentication.MMUsersJWTAuthentication"]`;
    - add the `MM_USERS_*` settings and `TEST_RUNNER = "apps.core.testing.TestRunner"`.
  - `config/api_urls.py`: remove the auth, profile, interests and locations routes, and `users`.
  - `requirements.txt`:
    - remove `djangorestframework_simplejwt`, `django-storages[s3]`, `boto3`, `Pillow`;
    - add `PyJWT==2.10.1`, `cryptography==45.*`.
  - `apps/sports/services.py` `user_name()` returns `user.display_name`.
  - `apps/sports/views.py`: every `user.full_name or user.phone` / `user.full_name or "Organiser"` becomes `user.display_name`.
  - `apps/realtime/auth.py`: `_user_for` uses `MMUsersJWTAuthentication` (replaced again in Task 16).
  - Existing tests: `make_user("+91…", full_name="X")` becomes `make_user("X")`.

**Migration decision.** The current migrations are all `0001` except `activities/0002`, and they reference removed models: `accounts.User.city` points to `locations.City`, and the activities migration depends on sports. No real users exist (spec §2.7, §9), so the baseline is **reset**:
- delete the migration files of the kept apps;
- run `python manage.py makemigrations accounts core sports payments notifications home`, giving one fresh `0001_initial` each. `core` gets its first migration in Task 3.

Existing local databases must be recreated: `docker compose down -v` or drop the old database. The database is now named `mm_tournaments` (Task 19), and the new compose file (Task 19) uses a new host port and volume anyway. README states this.

**Interfaces:**
- Produces:
  - **`apps.accounts.models.User(AbstractBaseUser, PermissionsMixin)`:**
    - `id = CharField(primary_key=True, max_length=40)`, assigned from the token's `sub` and never generated;
    - `display_name = CharField(max_length=80, blank=True)`, `is_active`, `is_staff`, `date_joined`;
    - `USERNAME_FIELD = "id"`.
    - `UserManager.create_user(id: str, display_name: str = "", **extra) -> User` sets an unusable password. `create_superuser(id, password)` is for local Django admin only.
    - There is no phone. The inherited `password` column stays but is unusable for every mm-users user (see the decisions in the report).
    - `__str__` returns `display_name or id`.
  - **`apps.accounts.authentication.verify_access_token(token: str) -> dict`:**
    - PyJWT `decode` with `algorithms=["RS256"]`, `audience=settings.MM_USERS_AUDIENCE`, `issuer=settings.MM_USERS_ISSUER`, `options={"require": ["exp","iat","sub","iss","aud"]}`;
    - it also requires `claims["token_type"] == "access"`;
    - **key:** `settings.MM_USERS_PUBLIC_KEY` if set; otherwise a module-level `PyJWKClient(settings.MM_USERS_JWKS_URL, cache_keys=True, lifespan=300)` and `get_signing_key_from_jwt` (by `kid`);
    - it raises `rest_framework.exceptions.AuthenticationFailed` on any failure.
  - **`provision_user(claims: dict) -> User`:**
    - `get_or_create(id=claims["sub"])`;
    - when `display_name != claims["name"]` or `is_staff != ("admin" in claims.get("roles", []))`, update those two fields only;
    - an inactive user raises `AuthenticationFailed`.
  - **`MMUsersJWTAuthentication(BaseAuthentication)`:**
    - `authenticate` reads `Authorization: Bearer <t>`; a missing header returns `None`;
    - `authenticate_header` returns `'Bearer realm="api"'`.
  - **`apps.core.testing`:**
    - `TEST_PRIVATE_PEM`, `TEST_PUBLIC_PEM`, `TEST_KID = "test-kid"`: an RSA 2048 key generated once per process with `cryptography`;
    - `make_token(user_id: str, name: str = "Player", roles=(), **claims) -> str` (aud, iss, exp = now + 3600, `token_type="access"`, `kid` header);
    - `make_user(name: str = "Player", *, id: str | None = None, is_staff: bool = False) -> User`; the id defaults to `new_id("usr")`;
    - `client_for(user=None) -> APIClient` with a `make_token` Bearer;
    - `data`, `error` unchanged;
    - `TestRunner(DiscoverRunner)`: `setup_test_environment` sets `settings.MM_USERS_PUBLIC_KEY = TEST_PUBLIC_PEM`.

- [ ] **Step 1: Failing tests** in `apps/accounts/test_auth.py`. Each one calls a protected route, `GET /v1/me/notifications`.
  - `test_valid_token_provisions_user`: token for `usr_aaaaaaaaaaaaaaaa`, name "Arjun K" → 200; `User.objects.get(pk="usr_aaaaaaaaaaaaaaaa").display_name == "Arjun K"`.
  - `test_name_and_roles_refresh_from_claims`: a second token with name "Arjun Kumar" and `roles=["admin"]` → `display_name == "Arjun Kumar"` and `is_staff is True`.
  - `test_expired_token_401`: `exp = now - 1` → 401 with `error.code == "UNAUTHORIZED"`.
  - `test_wrong_issuer_401` (`iss="other"`), `test_wrong_audience_401` (`aud="other"`), `test_wrong_key_401` (signed with a freshly generated key), `test_refresh_token_type_401` (`token_type="refresh"`).
  - `test_hs256_token_rejected`: a token signed with HS256 using the public PEM as secret → 401.
  - `test_jwks_lookup_by_kid`: with `override_settings(MM_USERS_PUBLIC_KEY="")`, patch `jwt.PyJWKClient.fetch_data` to return `{"keys":[<JWK of TEST_PUBLIC_PEM with kid "test-kid">]}` → 200. A token with `kid="unknown"` → 401. **No network.**
  - `test_anonymous_gets_401_with_bearer_challenge`: there is no header, so the `WWW-Authenticate` header starts with `Bearer`.
- [ ] **Step 2:** Run `python manage.py test apps.accounts`. **Expected:** FAIL, because the import of `apps.accounts.authentication` fails.
- [ ] **Step 3:** Implement. Delete the files listed above, reset the migrations, then run `makemigrations accounts sports payments notifications home`.
- [ ] **Step 4:** Run:
  - `python manage.py makemigrations --check --dry-run` → "No changes detected";
  - `python manage.py test apps` → PASS (sports, realtime, home and accounts);
  - `ruff check .` → clean.
- [ ] **Step 5:** Commit: "Thin local user verified from mm-users RS256 tokens; fresh migration baseline".

### Task 3: Outbox and HTTP helper

**Files:**
- Create:
  - `apps/core/outbox.py`;
  - `apps/core/http.py`;
  - `apps/core/management/commands/run_outbox.py`;
  - `apps/core/test_outbox.py`;
  - `apps/core/migrations/0001_initial.py` (generated).
- Modify: `apps/core/models.py` (`OutboxMessage`, exactly the contracts' fields, id prefix `obx`).

**Interfaces:**
- Produces (copied from the contracts):
  - `enqueue(topic: str, payload: dict, dedupe_key: str) -> None`;
  - `deliver_due(limit: int = 50) -> int`;
  - `handler(topic: str)` decorator;
  - `MAX_ATTEMPTS = 12`;
  - `python manage.py run_outbox [--once] [--interval 5]`.
- Produces: `apps.core.http.request_json(method: str, url: str, body: dict | None = None, headers: dict | None = None, timeout: float = 5) -> tuple[int, dict]`.
  - It uses `urllib.request`.
  - A non-2xx response raises `UpstreamError(status: int, body: dict)`, which subclasses `Exception`.
  - A connection error raises `UpstreamError(0, {})`.
  - The response JSON is returned unwrapped from `{"data": …}` when that key is present.

- [ ] **Step 1: Failing tests** (the same names as plan 01 Task 5, so the two copies stay aligned):
  - `test_enqueue_dedupes_and_resets`: enqueue twice with the same key → 1 row, the second payload, `attempts == 0`, `delivered_at is None`.
  - `test_deliver_due_marks_delivered_on_success`.
  - `test_failure_backs_off`: `attempts == 1`, `next_attempt_at >= now + 59s`.
  - `test_stops_after_12_attempts`: a row with `attempts=12` is not picked.
  - `test_unknown_topic_counts_as_failure`.
  - `test_request_json_unwraps_envelope_and_raises_on_500`: patch `urllib.request.urlopen`.
- [ ] **Step 2:** Run `python manage.py test apps.core.test_outbox`. **Expected:** FAIL.
- [ ] **Step 3:** Implement. `deliver_due` processes each row in its own `transaction.atomic()`, using `select_for_update(skip_locked=True)`.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Outbox (same design as mm-users) and JSON HTTP helper".

### Task 4: mm-users internal client, and organiser contact without public phone numbers

**Files:**
- Create: `apps/accounts/mm_users.py`, `apps/accounts/test_mm_users.py`.
- Modify:
  - `apps/sports/models.py`: remove `Tournament.organizer_phone`.
  - `apps/sports/services.py` `organizer_data`: drop `phone`.
  - `apps/sports/views.py`:
    - drop `organizer_phone=` in `TournamentListView.post`;
    - add `OrganiserContactView`.
  - `config/api_urls.py`: `tournaments/<id>/organiser-contact`.
  - Settings: `MM_USERS_URL`, `MM_USERS_API_KEY`, `MM_SUPPORT_PHONE` (default `""`).
  - Re-run `makemigrations sports`, then fold the result into `0001` (delete and regenerate; still pre-release).

**Interfaces:**
- Produces:
  - **`public_users(ids: list[str]) -> dict[str, dict]`:** `POST {MM_USERS_URL}/v1/internal/users/batch` with header `X-Api-Key`, in chunks of 100. The values are `PublicUser`.
  - **`contact(user_id: str) -> dict`:** `GET /v1/internal/users/{id}/contact` → `{id, fullName, phone}`.
  - **`ensure_local_users(ids: list[str]) -> dict[str, User]`:**
    - returns the existing local rows;
    - fetches the missing ones with `public_users`;
    - creates them with `display_name=displayName`;
    - leaves out unknown ids.
  - **`GET /v1/tournaments/{id}/organiser-contact` → `{name, phone}`:**
    - allowed only for staff, or for a caller with a registration in `confirmed|squad-short|partner-pending` for that tournament; everyone else gets 403;
    - a tournament with `organizer_user` null gets `{name: organizer_name, phone: MM_SUPPORT_PHONE or null}`;
    - an mm-users failure gives 502 `UPSTREAM_UNAVAILABLE`.

- [ ] **Step 1: Failing tests:**
  - `test_tournament_payloads_have_no_phone`: every key path in `GET /v1/tournaments/{id}` (recursive walk) has no key named `phone`. Same for `GET /v1/tournaments`.
  - `test_organiser_contact_only_for_registered_entrant`:
    - anonymous → 401;
    - a signed-in stranger → 403;
    - a user with a `confirmed` registration → 200 `{"name":"Meera Organiser","phone":"+919800000902"}` (patch `request_json`; assert the URL ends with `/v1/internal/users/<org id>/contact` and the header is `X-Api-Key: mm-tournament-users-dev-key`).
  - `test_ensure_local_users_creates_missing_rows_from_batch`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Organiser phone removed from public payloads; contact via mm-users".

### Task 5: Public tournament API (list, detail, quote) in the mobile `JoinTournament` shape

**Files:**
- Create:
  - `apps/sports/sport_ids.py`;
  - `apps/sports/projections.py`;
  - `apps/sports/tournament_query.py`;
  - `apps/sports/fees.py`;
  - `apps/sports/tests/test_public_tournaments.py`.
- Modify:
  - `apps/sports/models.py` (`Tournament`):
    - `sport` becomes `CharField(40)` with no choices, validated against `CATALOG_SPORT_IDS`;
    - add `entry_mode` (`team|solo|both`, default `team`);
    - add `fee_unit` (`team|player|pair`);
    - add `level` (`Open|Beginner friendly|Intermediate+|All levels`, default `Open`);
    - add `format_label` CharField(60) blank;
    - add `report_minutes_before` (default 30);
    - add `prize_split` JSON list of 3 paise values.
  - `apps/sports/serializers.py`:
    - `TournamentDraftSerializer` adds these fields;
    - `sport` becomes a ChoiceField over `CATALOG_SPORT_IDS`;
    - `TournamentQuerySerializer` is replaced (see below).
  - `apps/sports/draw.py` / `services.rules_for`: use `engine_sport(t.sport)` for `Match.sport` and `DEFAULT_RULES`.
  - `apps/sports/views.py`:
    - `TournamentListView.get` and `TournamentDetailView.get` return the new shape;
    - add `TournamentQuoteView`.
  - `config/api_urls.py`: `tournaments/<id>/quote`.
  - `apps/sports/tests/test_api.py`: discovery assertions now read `items`; `?phase=upcoming` is gone.

**Interfaces:**
- **`sport_ids.CATALOG_SPORT_IDS`:** a tuple of the 55 `id`s in `SPORTS_CATALOG` order, copied exactly.
- **`engine_sport(sport_id: str) -> str`:**
  - an id in `TOURNAMENT_SPORTS` maps to itself;
  - `table-tennis` maps to `table_tennis`;
  - anything else maps to `other` (result-only scoring).
- **`projections.join_tournament(t, viewer, origin: tuple[float, float] | None) -> dict`**, the keys of `JoinTournamentItem`:
  - `id`, `name`, `sport`, `organiser: {name, verified}`;
  - `startDate` / `endDate` (local `YYYY-MM-DD`), `startTime` (local `HH:MM`), `reportMinutesBefore`;
  - `venue: {name, area, lat, lng}`;
  - `format` (`format_label`, or the title-cased `format`);
  - `entryMode`, `squadMin` / `squadMax` (from `team_size`, else 1/1, and 1/2 for `both`);
  - `fee` (rupees), `feeUnit`, `slotsTotal` (`capacity`), `slotsFilled` (`held_count`; see Task 10, and until then `entrants.count()`);
  - `prizePool` (rupees), `prizeSplit` (rupees ×3, `[0,0,0]` when empty);
  - `level`, `registrationClosesAt`, `featured`, `rules`;
  - `registeredPreview`: up to 4 of `{initials: entrant.short_name, color: entrant.color}`;
  - `distanceKm` (rounded to 1 decimal place; `null` without an origin);
  - extras: `phase` (`effective_phase`), `isSaved`.
- **`tournament_query.list_tournaments(p: dict, viewer) -> dict`**, the `ListResult` shape: `{items, total, todayCount, venueCount, hasMore, page}`.
- **Query params** (flat, replacing the spec's single `filters` object):
  - `lat`, `lng`, `rangeKm` (1–100, default 25), `dateFrom`, `dateTo`, `sport`, `q`;
  - `solo`, `beginner`, `prize20k` (booleans), `maxFee` (rupees), `level`, `entry` (`team|solo`);
  - `sort` (`soonest|nearest|fee|prize`), `page` (0-based), `pageSize` (1–50, default 20).
  - The filter semantics are exactly the mock's `listTournaments`, **except** that full tournaments are listed, because they can be waitlisted.
- **Detail:** `GET /v1/tournaments/{id}?lat&lng` returns `join_tournament` with `distanceKm` from that origin, or `null` when it is missing.
- **Visibility and ordering:**
  - Only `effective_phase() == registration_open` tournaments that have not closed are listed.
  - Distance: `bounding_box` pre-filter, then `haversine_km` in Python, capped at 500 candidates.
  - Ties are broken by `starts_at`, then `id`.
- **`fees.quote(t, mode: str) -> dict`** → `{"lines":[{"label","amount"}], "total"}` in rupees.
  - **qty** is 2 when `fee_unit == "player"` and `mode == "doubles"`, otherwise 1.
  - **Labels:** `"Entry fee"`, `"Entry fee (×2 players)"`, `"Platform fee"`.
  - **A free tournament** has an empty `lines` list and `total` 0.
  - **Allowed modes:** `team` → `{team}`; `solo` → `{solo}`; `both` → `{singles, doubles}`. Any other mode gives 422 `fields.mode`.
  - Also produces `fees.amounts(t, mode) -> tuple[int, int]`, which returns `(entry_paise, platform_paise)`.

- [ ] **Step 1: Failing tests** in `test_public_tournaments.py`. The fixture tournaments are at the mock's coordinates: KPL at (10.0125, 76.3512), Aluva at (10.1076, 76.3516).
  - `test_list_computes_distance_on_server`: with `lat=10.0159&lng=76.3419&rangeKm=5` the items are `["kpl"]` and `items[0]["distanceKm"] == 1.1`. With `rangeKm=15` both are returned and sorted by `soonest`.
  - `test_sort_and_filters`: `sort=fee` is ascending by `fee`; `sort=prize` is descending; `maxFee=1000` drops the ₹2,500 one; `solo=1` keeps only `entryMode != "team"`.
  - `test_paging`: 25 tournaments, `pageSize=10&page=2` → 5 items, `hasMore` False, `total` 25.
  - `test_today_and_venue_counts`.
  - `test_detail_shape_matches_join_tournament`: the keys are a superset of the TS `JoinTournamentItem` keys (list them in the test). `fee == 2500`, `feeUnit == "team"`, `startTime == "07:00"`.
  - `test_quote_doubles_per_player`: fee 50000 paise, `fee_unit="player"`, `entry_mode="both"` → `{"lines":[{"label":"Entry fee (×2 players)","amount":1000},{"label":"Platform fee","amount":50}],"total":1050}`.
  - `test_quote_team`: `{"lines":[{"label":"Entry fee","amount":2500},{"label":"Platform fee","amount":50}],"total":2550}`.
  - `test_quote_rejects_wrong_mode`: `mode=team` on a `solo` tournament → 422.
  - `test_draft_hidden_from_list_and_detail` (the IDOR case: a stranger gets 404 on a draft id).
  - `test_pickleball_tournament_uses_result_engine`: fixtures for a pickleball tournament give `Match.sport == "other"`.
- [ ] **Step 2:** Run `python manage.py test apps.sports`. Expected: FAIL.
- [ ] **Step 3:** Implement. Regenerate `sports/0001_initial` (still pre-release).
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Tournament list/detail/quote in the mobile JoinTournament shape; server-side distance".

### Task 6: Match cards (list, detail) and lineups on `Match`

**Files:**
- Modify:
  - `apps/sports/models.py` (`Match`): add `lineups = JSONField(default=dict)` (`{"home":[user ids], "away":[user ids]}`) and `profiling_match_id = CharField(64, blank=True)`.
  - `apps/sports/models.py` (`Entrant`): add `team` FK nullable (to `Team`, created in Task 8, so this task adds only `member_ids = JSONField(default=list)` and `color = CharField(9, default="#071B49")`).
  - `apps/sports/engine/scoring.py` `reduce_sets`: also return `sets=sets` in `_summary`. This is the only engine change.
  - `apps/sports/projections.py`: `match_card`.
  - `apps/sports/views.py`: `MatchListView.get` and `MatchDetailView.get` return `match_card`. The write responses (events, undo, verify, patch) keep `match_data`.
  - `apps/realtime/consumers.py`: `_match_payload` uses `match_card`.
- Test: `apps/sports/tests/test_match_cards.py`.

**Interfaces:**
- **`match_card(m, viewer) -> dict`**, the mobile `Match` shape plus inline teams:
  - `id`, `tournamentId`, `sport` (the tournament's canonical id);
  - `status`: `live|scheduled|completed`; `abandoned` is shown as `completed`;
  - `homeTeamId`, `awayTeamId`;
  - `home` / `away`: `{id, name, shortName, color}` (`id` `tbd_<label>` while unknown);
  - `tournament`: `{id, name, shortName}`, where `shortName` is `short_name(t.name)`;
  - `score`, `statusText`, `result` (`result_line` or null);
  - `groundId` (`""`), `venue` (`{name, area, lat, lng}`), `startTime`, `stage`;
  - `events`, `lineups`, `lastUpdated` (`updated_at`), `viewer`.
- **`score`** depends on the engine sport:
  - cricket: `{"kind":"cricket","home":{runs,wickets,overs},"away":…,"target"?,"maxOvers"}`; `overs` is `f"{balls // bpo}.{balls % bpo}"` and `target` is first-innings runs + 1 once a second innings exists;
  - badminton and volleyball: `{"kind":"sets","home":[per-set points],"away":[…]}`;
  - everything else: `{"kind":"goals","home":tally.home,"away":tally.away}`.
- **`statusText`:**
  - scheduled: `"Starts h:mm AM"` (local time);
  - live: the engine `stage`;
  - completed: `"FT"`.
- **`events`** keep only notable engine events, mapped as follows:

  | Engine event | `MatchEvent` |
  |---|---|
  | football `goal` | `goal` |
  | cricket `ball` with `wicket` | `wicket` |
  | cricket `ball` with `runs` in (4, 6) | `boundary` |
  | `period` / `innings_start` / `result` | `info` |

  `minute` is a string (`"23'"` for football, otherwise `""`), and `text` is `describe(event, names)`.
- **`lineups`:** `{"home":[{"name"}],"away":[…]}`, from `m.lineups`, otherwise `default_lineup(entrant)`, with names taken from `User.display_name`. Entrants added by the organiser with no `member_ids` fall back to `roster` names.
- **`services.default_lineup(entrant) -> list[str]`** returns `entrant.member_ids`.

- [ ] **Step 1: Failing tests:**
  - `test_football_card_goals_and_events`: two home goals and one away → `score == {"kind":"goals","home":2,"away":1}`, and two `goal` events with side.
  - `test_cricket_card_overs_and_target`: first innings 98/9 in 60 legal balls, second innings 12 balls → `away.overs == "2.0"`, `target == 99`.
  - `test_badminton_card_sets`: `score["home"] == [21, 18]`.
  - `test_ws_match_payload_is_card`: the realtime test is updated so the first message's `data` has a `score` key.
  - `test_list_live_first`: the existing `STATUS_ORDER` ordering is kept.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Regenerate `sports/0001`.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Match cards in the mobile Match shape; lineups field".

### Task 7: `GET /home`

**Files:** Modify `apps/home/views.py`, `apps/home/tests.py`.

**Interfaces:**
- `GET /v1/home?lat&lng&area` (`AllowAny`) returns:
  - `live`: up to 10 `match_card`s with status `live`, newest first;
  - `promos`: the `HomePromo` shape, with `date: {day, month}` derived from the linked tournament for `kind=event`;
  - `upcomingTournaments`: up to 10 `join_tournament`s with `distanceKm` from the origin, soonest first;
  - `stats`: `{minEntryFee, activeTeams, playersNearby, tournamentsThisMonth}`, the plan 04 `ApiHome.stats`:
    - `minEntryFee` is in rupees, over open tournaments only;
    - `activeTeams` is the `Team` count (Task 8; 0 until then);
    - `playersNearby` is the number of distinct `TeamMember` users whose team has lat/lng within 15 km of the origin, or `null` with no origin;
    - **unread notifications are not here.** The app reads `unreadCount` from `GET /me/notifications?limit=1`.
- **Origin:** `lat`/`lng`, otherwise `AREA_CENTRES[area]`, otherwise none.
- **No** `nearYou`, `highlights`, `grounds`, `coaches` or `groups` keys (spec §5.2; plan 04 does not read them).

- [ ] **Step 1: Failing tests:**
  - `test_home_sections_and_stats`:
    - the keys are exactly `{"live","promos","upcomingTournaments","stats"}`;
    - the `stats` keys are exactly `{"minEntryFee","activeTeams","playersNearby","tournamentsThisMonth"}`;
    - `minEntryFee == 300` with tournaments at ₹300 and ₹2,500;
    - `live[0]` has `tournament.id` and `venue.name`.
  - `test_home_area_fallback`: `area=Kakkanad` gives `upcomingTournaments[0]["distanceKm"]` that is not `None`.
  - `test_unread_count_on_notifications`: `GET /v1/me/notifications?limit=1` has `unreadCount` (the existing behaviour, pinned).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Home feed: live, promos, upcoming, near you, counts".

### Task 8: Teams, invites and recommended teams

**Files:**
- Create: `apps/sports/teams.py`, `apps/core/permissions.py`, `apps/sports/tests/test_teams.py`.
- Modify:
  - `apps/sports/models.py`: `Team`, `TeamMember`, and `Entrant.team` FK.
  - `apps/sports/views.py`: `MyTeamsView`, `TeamCreateView`, `InviteView`, `InviteAcceptView`, `RecommendedTeamsView`.
  - `config/api_urls.py`: `me/teams`, `teams`, `teams/recommended` (before `teams/invites/…`), `teams/invites/<code>`, `teams/invites/<code>/accept`.
  - Settings: `INVITE_BASE_URL` (default `https://meramaidaan.app/t/`), `TEAM_MAX_MEMBERS` (default 25).

**Interfaces:**
- **`Team(PrefixedIdModel, TimestampedModel)`**, prefix `tem`:
  - `captain` FK user, `sport` (canonical), `name` (3–40 characters), `color` (default `#071B49`);
  - `level` (`beginner|intermediate|advanced|professional`, default `intermediate`);
  - `area`, `lat`, `lng` (nullable);
  - `invite_code = CharField(32, unique)`, set to `secrets.token_urlsafe(16)` (128 bits, spec §7.6).
- **`TeamMember`:** `(team, user, role captain|member, joined_at)`, unique `(team, user)`. The captain row is created with the team.
- **`apps.core.permissions`:**
  - `IsTournamentOrganiser`, `IsTeamCaptain`, `IsRegistrant`, `IsChallengeSide`, `IsStaff`;
  - each is a DRF object permission;
  - views call `self.check_object_permissions(request, obj)` after a scoped lookup.
- **`projections.my_team(team) -> dict`:** `{id, name, initials, color, sport, players}`.
- **`projections.explore_team(team, origin) -> dict`:** the `ExploreTeam` keys plus `distanceKm`.
- **Endpoints:**
  - `GET /v1/me/teams?sport` → `MyTeam[]` (teams where the caller is a member).
  - `POST /v1/teams {name, sport, color?, area?, lat?, lng?, level?}` → 201 `MyTeam & {inviteLink: INVITE_BASE_URL + invite_code}`.
  - `GET /v1/teams/invites/{code}` (signed-in) → `{team: MyTeam, captainName, alreadyMember}`. An unknown code gives 404.
  - `POST /v1/teams/invites/{code}/accept` → `MyTeam`, idempotent for existing members.
    - It gives 409 `TEAM_FULL` at `TEAM_MAX_MEMBERS`.
    - Then it calls `registrations.add_member_to_active_entries(team, user)`. Task 10 creates that function; until then this call is a no-op stub in `teams.py`.
  - `GET /v1/teams/recommended?sports=a,b&levels=x,y&lat&lng` (every parameter optional; plan 04 sends only `lat`/`lng` and ranks on the phone):
    - up to 50 `ExploreTeam`s, excluding the caller's teams;
    - ordered by level match first (only when `levels` is given), then distance (with no origin, by name).

- [ ] **Step 1: Failing tests:**
  - `test_create_team_returns_invite_link`: the link starts with `https://meramaidaan.app/t/` and its code is at least 22 characters; `players == 1`.
  - `test_invite_accept_adds_member_once`: accepting twice → `players == 2`.
  - `test_invite_requires_login`: anonymous → 401.
  - `test_team_full`: `TEAM_MAX_MEMBERS=2` → the third acceptance gets 409 `TEAM_FULL`.
  - `test_recommended_excludes_my_teams_and_filters_sport`.
  - `test_me_teams_only_mine` (IDOR: another user's team is not listed).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Regenerate `sports/0001`.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Teams with unguessable invite codes; recommended teams".

### Task 9: Payments: checkout verification per gateway, recorded refunds, and a registration handler hook

**Files:**
- Modify:
  - `apps/payments/models.py` (`Payment`): add `refunded_amount` (paise, default 0), `refund_id` (CharField(64) blank), and status `partially_refunded`.
  - `apps/payments/gateways.py`, `apps/payments/services.py`.
  - `config/settings.py`: **remove** the `ALLOW_TEST_PAYMENTS` escape hatch (spec §7.9: the test gateway is refused in prod, with no override).
- Test: `apps/payments/tests.py` (new).

**Interfaces:**
- **`verify_checkout(payment, proof: dict) -> tuple[bool, str]`**, a method on each gateway, which returns `(ok, gateway_payment_id)`:
  - **`TestGateway`:** the proof is `{"testOutcome": "success" | "failed"}`, the body plan 04 sends.
    - `success` → `(True, f"test_pay_{payment.id}")`;
    - `failed` → `(False, "")`;
    - anything else → 422 `fields.testOutcome`.
    - The test gateway is refused in prod, so this path never handles real money.
  - **`RazorpayGateway`:** the proof is `{"razorpayOrderId","razorpayPaymentId","razorpaySignature"}`.
    - It runs the existing `checkout_signature_ok` (HMAC with `compare_digest`) and checks `razorpayOrderId == payment.order_id`.
- **`create_order` client dicts** keep the existing shape. `provider` is `"test"` or `"razorpay"`.
- **`refund(payment, amount: int) -> str`** (returns the refund id), on both gateways:
  - Test: `f"test_rfnd_{payment.id}_{payment.refunded_amount + amount}"`.
  - Razorpay: `POST https://api.razorpay.com/v1/payments/{gateway_payment_id}/refund` with `{"amount": amount}`; a failure raises `ApiError("PAYMENT_GATEWAY_ERROR", …, 502)`.
- **`services.create_payment(user, purpose: str, object_id: str, amount: int) -> tuple[Payment, dict]`:** creates the gateway order and returns the client dict with `amount` added.
- **`services.refund(payment_id: str, amount: int) -> Payment`:**
  - locks the row; requires the status `paid|partially_refunded` and `amount <= amount - refunded_amount`;
  - calls the gateway, then adds to `refunded_amount`;
  - status becomes `refunded` when the payment is fully refunded, otherwise `partially_refunded`;
  - `amount == 0` does nothing.
- **`HANDLERS`:** `{"registration": "apps.sports.registrations.on_payment_update"}`. Task 10 creates that function; until then the module path does not exist, so this entry is added in Task 10.

- [ ] **Step 1: Failing tests:**
  - `test_test_gateway_verify_outcomes`: `success` → `(True, "test_pay_<id>")`; `failed` → `(False, "")`; `"maybe"` → `ApiError` 422.
  - `test_razorpay_verify_rejects_tampered_signature`: with `RAZORPAY_KEY_SECRET="s"`, a correct HMAC → True; one flipped character → False.
  - `test_refund_partial_then_full`: 55000 paid, refund 50000 → `partially_refunded` with `refunded_amount == 50000`; refund 5000 → `refunded`; one more refund → `ApiError`.
  - `test_webhook_is_idempotent`: two `payment.captured` webhooks for one order → `mark` handler called once (patch `HANDLERS`).
  - `test_prod_refuses_test_gateway`: a subprocess runs `python -c "import django, os; os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings'); django.setup()"` with `APP_ENV=prod`, `PAYMENT_GATEWAY=test`, `DEBUG=false` and `SECRET_KEY` set → non-zero exit, and stderr contains `PAYMENT_GATEWAY=test`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Regenerate `payments/0001`.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Signed test checkout, gateway-recorded refunds".

### Task 10: Register, pay straight away, confirm, and create the entrant on confirm

**Files:**
- Create:
  - `apps/sports/registrations.py`;
  - `apps/notifications/services.py`;
  - `apps/sports/tests/test_registrations.py`;
  - `apps/sports/tests/test_capacity_race.py`.
- Modify:
  - `apps/sports/models.py` (`Registration`), rewritten:
    - `tournament`, `user`, `entrant`, `team` FK nullable, `partner` FK user nullable, `partner_accepted_at`;
    - `mode` (`team|solo|singles|doubles`), `status` (the 7 values in Global Constraints, `max_length=16`);
    - `entry_fee` and `platform_fee` (paise), `payment` FK `payments.Payment` nullable;
    - `hold_expires_at` nullable and indexed, `refund_amount` (paise, nullable), `note`, `created_at`, `updated_at`;
    - **removed:** `payment` (the choice field), `amount_due`, `age_category`, `entrant_name`, `entry_mode`, `entry`, `company`, `players`, `submitted_by`, `referee`.
  - `apps/sports/services.py`:
    - `PENDING_STATUSES = (WAITLISTED,)`;
    - `HOLDING_STATUSES = (PAYMENT_PENDING, CONFIRMED, SQUAD_SHORT, PARTNER_PENDING)`;
    - `registration_data` matches the new fields (organiser view).
  - `apps/sports/views.py`:
    - `RegistrationsView.post` is removed (organiser `GET` stays);
    - add `RegistrationCreateView`, `RegistrationConfirmView`, `PartnerAcceptView`;
    - `RegistrationPaidView` calls `confirm_paid(reg, offline=True)`.
  - `apps/payments/services.py`: `HANDLERS["registration"]`.
  - `config/api_urls.py`:
    - add `registrations`, `registrations/<id>/confirm`, `registrations/<id>/partner-accept`;
    - remove `tournaments/<id>/registrations` POST (organiser GET only).
  - `apps/sports/tests/test_api.py`: `test_register_review_pay_and_waitlist` is replaced by these tests.

**Interfaces:**
- **`held_count(t, now) -> int`:** the number of registrations in `CONFIRMED|SQUAD_SHORT|PARTNER_PENDING`, plus `PAYMENT_PENDING` with `hold_expires_at >= now`.
- **`create_registration(user, tournament_id, mode, team_id=None, partner_id=None) -> tuple[Registration, dict | None]`.** Inside `transaction.atomic()`:
  1. Lock the tournament with `select_for_update`.
  2. Check that registration is open (409 `REGISTRATION_CLOSED`), and that the mode is allowed (422 `fields.mode`).
  3. **Team mode:** the caller must captain `team_id`, which must have the same sport, and its member count must be `≤ squadMax` (422 `fields.teamId`). The team may not already have an active registration (409 `CONFLICT`).
  4. **Doubles:** `partner_id` must differ from the caller and resolve through `ensure_local_users` (422 `fields.partnerId`).
  5. The caller may not already have an active registration (409 `CONFLICT`).
  6. **Capacity full** (owner decision 8): create it `waitlisted` with no order. When the waitlist already holds `WAITLIST_MAX` entries (setting, default 20), raise 409 `SLOT_TAKEN` instead; that is the spec §6 error, kept for this case only.
  7. **Free tournament:** go straight to `confirm_paid` (no fee, no platform fee).
  8. **Otherwise:** `payment_pending`, `hold_expires_at = now + 15 min`, `create_payment(user, "registration", reg.id, entry + platform)`, and return the client dict.
- **`confirm_paid(reg, offline: bool = False) -> Registration`:**
  - Creates the `Entrant`:
    - **team:** name, short name, colour and `member_ids` from the `TeamMember`s; kind `team`;
    - **solo/singles:** `[user]`, kind `player`, name = display name;
    - **doubles:** `[user, partner]`, kind `team`, name `"A / B"`.
  - Sets the status:
    - `squad-short` if team members < `squadMin`;
    - `partner-pending` for doubles not yet accepted;
    - otherwise `confirmed`.
  - Clears `hold_expires_at` and calls `notify([user], "registration_confirmed", …)`. Doubles also notify the partner (`"partner_invite"`).
- **`on_payment_update(payment)`:** on `paid` with the registration in `payment_pending`, it calls `confirm_paid`. Task 11 adds the expired-and-swept branch.
- **`add_member_to_active_entries(team, user)`:**
  - for each registration of the team with status `confirmed|squad-short` whose tournament is not completed;
  - appends the user to `entrant.member_ids` and `roster` (up to `squadMax`);
  - `squad-short` becomes `confirmed` once members reach `squadMin`.
- **`notify(user_ids, type: str, title: str, body: str = "", data: dict | None = None) -> None`:** creates `Notification` rows and calls `broadcast.to_users(…, "notification.created", …)`.
- **Endpoints:**
  - **`POST /v1/registrations {tournamentId, mode, teamId?, partnerId?}`** → 201 `{registrationId, registration, paymentOrder}`.
    - `paymentOrder` is `{orderId, amount (rupees), provider: "test"|"razorpay", ...the rest of the gateway client dict}`, or `null` when `waitlisted` or when free and already `confirmed`.
  - **`POST /v1/registrations/{id}/confirm`.** The body is the gateway proof (Task 9): `{testOutcome}` for the test gateway, or the three Razorpay fields.
    - It looks up `reg` with `user=request.user` (otherwise 404).
    - It requires status `payment_pending`.
    - `get_gateway().verify_checkout(reg.payment, body)`:
      - `ok` → `payments.services.mark(PAID, gateway_payment_id=…)`, which triggers the handler;
      - not ok → `mark(FAILED)` and 400 `PAYMENT_FAILED`. The hold stays until expiry or cancel.
    - It returns the `Registration` shape directly (plan 04 maps the body as a `Registration`).
  - **`POST /v1/registrations/{id}/partner-accept`:** the partner only (otherwise 404); `partner-pending` → `confirmed`.
- **The `Registration` shape** (the mobile `Registration` plus extras):
  - `registrationId`, `tournamentId`, `mode`;
  - `teamName?`, `playerName?` (the registrant's display name), `partnerName?`;
  - `playersCount`, `squadMin`, `amount` (rupees, entry + platform);
  - `paid` (payment status `paid|partially_refunded|refunded`, or offline), `status`, `refund?` (rupees);
  - `holdExpiresAt?`, `paymentOrder?` (while `payment_pending`).

- [ ] **Step 1: Failing tests** in `test_registrations.py`:
  - `test_register_holds_slot_and_returns_order`: fee ₹500 solo → `registration.status == "payment_pending"`, `paymentOrder == {"orderId": …, "amount": 550, "provider": "test"}` (subset), and `holdExpiresAt` about 15 minutes from now (±5 s).
  - `test_confirm_test_success_creates_entrant`: `{"testOutcome":"success"}` → the body's `status == "confirmed"`, `paid is True`, `amount == 550`, one `Entrant` with `member_ids == [user.id]`, and one `Notification` of type `registration_confirmed`.
  - `test_confirm_test_failed_400`: `{"testOutcome":"failed"}` → 400 `PAYMENT_FAILED`, no entrant, and the status is still `payment_pending`.
  - `test_confirm_razorpay_bad_signature_400`: under razorpay settings, a tampered `razorpaySignature` → 400 and no entrant.
  - `test_confirm_other_users_registration_404` (IDOR).
  - `test_full_tournament_waitlists_then_slot_taken`: capacity 1, already held → 201 `waitlisted` with `paymentOrder is None`. With `WAITLIST_MAX=1` and the waitlist full, the next attempt → 409 `SLOT_TAKEN`.
  - `test_team_short_squad_then_invite_confirms`: `squadMin=3`, a team of 2 → after confirm, `squad-short`; a third member accepts the invite → `confirmed` and the entrant's `member_ids` has 3 ids.
  - `test_doubles_partner_pending_then_accept`: the partner is provisioned through a patched `public_users` → `partner-pending`; partner-accept → `confirmed`; a stranger's partner-accept → 404.
  - `test_free_tournament_confirms_without_payment`: fee null → `status == "confirmed"`, `paymentOrder is None`, `amount == 0`, no `Payment` row.
  - `test_webhook_confirms_too`: a valid Razorpay webhook (`override_settings(PAYMENT_GATEWAY="razorpay", RAZORPAY_KEY_ID="rzp_test_x", …)`) for the order → `confirmed`. Replaying it creates no second entrant.
  - `test_cannot_register_twice` → 409 `CONFLICT`.

  In `test_capacity_race.py` (a `TransactionTestCase`), `test_two_players_last_slot`:
  - capacity 1;
  - two threads, each calling `create_registration` on its own connection (`connection.close()` at the end of each thread);
  - **Expected:** exactly one registration is `payment_pending`, the other is `waitlisted`, and `held_count == 1`.
- [ ] **Step 2:** Run `python manage.py test apps.sports`. Expected: FAIL.
- [ ] **Step 3:** Implement. Regenerate `sports/0001`. `generate()` needs no change, because only confirmed (paid) entries are `Entrant`s.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Pay-straight-away registration with holds, waitlist entry and confirm".

### Task 11: Cancel, reject, refund rules, hold expiry and waitlist offers

**Files:**
- Modify:
  - `apps/sports/registrations.py`;
  - `apps/sports/views.py`:
    - `RegistrationCancelView` → `cancel_by_player`;
    - `RegistrationDecisionView`: reject only;
    - `PhaseView`: `cancelled` → `cancel_tournament`.
  - `apps/sports/serializers.py` `DecisionSerializer`: `decision` choices `["reject"]`, `note?`.
- Create:
  - `apps/sports/management/commands/expire_holds.py` (`--loop`, `--interval 60`);
  - `apps/sports/tests/test_refunds.py`.

**Interfaces:**
- **`offer_next(t, now)`:** while `held_count < capacity` and a `waitlisted` entry exists, the oldest one becomes `payment_pending` with `hold_expires_at = now + 2 h`, gets a new payment order, and is notified (`"spot_offered"`).
- **`expire_holds(now=None) -> int`:**
  - each `payment_pending` registration with `hold_expires_at < now` is handled under its tournament lock;
  - it becomes `cancelled` with note `"Payment window expired"`;
  - its payment is marked `failed`;
  - then `offer_next`;
  - also called lazily at the start of `create_registration` and `GET /me/registrations`.
- **`cancel_by_player(reg, now) -> Registration`:**
  - `payment_pending` / `waitlisted` → `cancelled` with no refund;
  - paid statuses:
    - refund `entry_fee` if `starts_at - now >= 48 h`, otherwise 0;
    - the platform fee is never refunded;
    - `refund_amount` is recorded;
    - the entrant is removed, which gives 409 if fixtures include it (existing rule);
  - then `offer_next`.
- **`reject(reg, note) -> Registration`:**
  - organiser only (`IsTournamentOrganiser`);
  - any non-terminal status → `rejected`;
  - paid → refund `entry_fee + platform_fee`;
  - the entrant is removed;
  - notify `"registration_rejected"`; `offer_next`.
- **`cancel_tournament(t)`:** every paid registration → refund in full and `cancelled`; every other non-terminal one → `cancelled`.
- **`on_payment_update`, new branch:** a `paid` payment for a registration already `cancelled` because its hold expired → `refund(payment, full amount)`. `RegistrationConfirmView` on a registration cancelled by expiry answers 409 `HOLD_EXPIRED` before verifying anything.

- [ ] **Step 1: Failing tests** in `test_refunds.py`. The fee is ₹500 and the platform fee ₹50.
  - `test_player_cancel_49h_before_refunds_entry_only`: `refund == 500`, and `Payment.refunded_amount == 50000`.
  - `test_player_cancel_47h_before_refunds_nothing`: `refund == 0`; no gateway refund call (patch and assert not called).
  - `test_organiser_reject_refunds_everything`: `refund == 550`, `status == "rejected"`.
  - `test_reject_by_non_organiser_403` (IDOR); `test_approve_is_gone_422`.
  - `test_organiser_cancels_tournament_refunds_all`: two paid entries → both `refund == 550`.
  - `test_expired_hold_frees_slot_without_sweeper`: capacity 1, a hold expired 1 s ago → another player's register → `payment_pending`.
  - `test_expire_holds_offers_waitlist_with_2h_window`: after `expire_holds()` the head of the waitlist is `payment_pending`, `hold_expires_at` is now + 2 h (±5 s), and it has a `Payment` with status `created`.
  - `test_late_payment_after_sweep_refunded_409`: a swept registration, then a Razorpay `payment.captured` webhook for its order → `Payment.status == "refunded"` and the entrant count is unchanged. Confirm on the same registration → 409 `HOLD_EXPIRED`.
  - `test_cancel_releases_unpaid_hold` (plan 04 Review Focus 4): register `payment_pending`, then `POST /registrations/{id}/cancel` → `cancelled`, `refund == 0`, and the payment is `failed`. A second player can now take the single slot.
  - `test_cancel_other_users_registration_404` (IDOR).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Refund policy, reject with full refund, hold expiry and waitlist offers".

### Task 12: My registrations (upcoming, and completed with results)

**Files:**
- Create: `apps/sports/results.py`, `apps/sports/tests/test_my_registrations.py`.
- Modify:
  - `apps/sports/views.py`: `MyRegistrationsView`.
  - `config/api_urls.py`: remove `me/tournaments`, `me/matches`, `me/clubs`.

**Interfaces:**
- **`GET /v1/me/registrations?status=upcoming&lat&lng`** → `UpcomingEntry[]`:
  - each is the `Registration` shape plus `tournament: join_tournament(...)`;
  - statuses: `payment_pending`, `confirmed`, `squad-short`, `partner-pending`, `waitlisted`;
  - the tournament's local end date is today or later;
  - soonest first, at most 50.
- **`GET /v1/me/registrations?status=completed&page&pageSize`** (default 10) → `{items: CompletedEntry[], hasMore, stats: {played, titles, podiums, won}}`:
  - **completed** means the tournament phase is `completed`, or `ends_at < now` and the registration had an entrant;
  - newest first;
  - `won` is in rupees;
  - **`CompletedEntry`:** `{registrationId, tournament: {id, name, sport, endDate}, teamName?, playerName?, result: RegResult}`.
  - The registrant also sees a completed entry when they are a partner or team member? **No:** only registrations they own. This is noted for plan 04.
- **`results.entrant_result(t, entrant) -> dict`** (`RegResult` `{place, label, short, summary, prizeWon}`):
  - **knockout final verified:** the winner is `{1, "WINNER", "1"}` and the loser `{2, "RUNNER-UP", "2"}`;
  - **knocked out earlier:** `place` is null; `label` is the last match's round name upper-cased without the trailing "S" (`"SEMI-FINAL"`, `"QUARTER-FINAL"`, `"ROUND OF 16"`); `short` comes from `{"SEMI-FINAL":"SF","QUARTER-FINAL":"QF"}`, otherwise `"R16"`-style;
  - **league or round robin:** the standings position from `standings()` over `verified_results`; positions 1–3 are podium places (`"WINNER"`, `"RUNNER-UP"`, `"3RD PLACE"`); otherwise `"LEAGUE"` with short `"League"`;
  - **group stage without qualifying:** `"GROUP STAGE"` with short `"Group"`;
  - `summary` is the `result_line` of the entrant's last verified match;
  - `prizeWon` is `prize_split[place-1] // 100`, otherwise 0.
  - The engine has no 3rd-place match, so knockout `place` is never 3.

- [ ] **Step 1: Failing tests:**
  - `test_upcoming_soonest_first_with_tournament`;
  - `test_completed_knockout_winner`: a 4-team knockout, all verified, with the user's team winning the final → `result == {"place":1,"label":"WINNER","short":"1","summary":"<Team> won 2–1","prizeWon":25000}` (with `prize_split=[2500000, …]`), and `stats.titles == 1`;
  - `test_completed_semifinal_loser`: `{"place":None,"label":"SEMI-FINAL","short":"SF",…}`;
  - `test_other_users_registrations_not_listed` (IDOR).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "My Tournaments: upcoming entries and completed results".

### Task 13: Challenges (model, create and rematch, search, mine, recent, detail)

**Files:**
- Create: `apps/sports/challenges.py`, `apps/sports/tests/test_challenges.py`.
- Modify:
  - `apps/sports/models.py`: `Challenge`, `ChallengeReport`.
  - `apps/sports/projections.py`: `challenge_view`.
  - `apps/sports/views.py`: `ChallengeListCreateView`, `ChallengeDetailView`, `MyChallengesView`, `MyRecentChallengesView`.
  - `config/api_urls.py`: `challenges`, `challenges/<id>`, `me/challenges`, `me/challenges/recent`.

**Interfaces:**
- **`Challenge`**, prefix `chl`:
  - `title`, `sport` (canonical; any `CATALOG_SPORT_IDS`), `format` (≤60), `level` (the 4 skill levels);
  - `status` (`open|pending|upcoming|completed|disputed|declined`);
  - `date`, `time`, `venue` JSON `{name, area, lat, lng}`, `venue_lat`, `venue_lng`;
  - `created_by` FK user;
  - `challenger_team` FK nullable and `challenger_user` FK (always the creator);
  - `opponent_team` FK nullable and `opponent_user` FK nullable;
  - `rematch_of` FK self nullable, `note` (≤300), `created_at`, `updated_at`.
- **`ChallengeReport`:** `(challenge, side challenger|opponent, outcome win|loss|draw, score ≤40, reported_by, at)`, unique `(challenge, side)`.
- **A side** is the team when a team is set, otherwise the user.
  - **Members of a side:** for a team, its `TeamMember` users; for a player, that user.
  - **Representative:** the team captain, or that user.
- **`challenge_view(c, viewer) -> dict`**, the mobile `Challenge` shape:
  - `id`, `title`, `sport`, `format`, `level`, `status`, `date` (`YYYY-MM-DD`), `time` (`HH:MM`), `venue`;
  - `challenger`, `opponent?`: each `{id, name, initials, color, kind: team|player}`;
  - `mine` (the viewer is a member of either side);
  - `result?` (completed only, from the viewer's side: `{outcome, score?}`; for a viewer who is not a side, from the challenger's side);
  - `rematchOf?`;
  - **the plan 04 flags:**
    - `mySide?`: `"challenger"|"opponent"`, when the viewer is a member of a side;
    - `canRespond`: the viewer represents the opponent of a `pending` challenge;
    - `canReport`: status `upcoming|disputed`, `date <= today`, the viewer represents a side, and that side has not reported (or the challenge is disputed);
    - `resultState?`: `"awaiting-opponent"` when my side reported and the other has not, `"disputed"` when disputed, otherwise absent.
- **`POST /v1/challenges`** `{sport, format, level, date, time, venue, asTeamId?, opponent?: {id, kind}, title?, note?, rematchOf?}` → 201 `Challenge`:
  - with no `opponent`, `status` is `open`; otherwise `pending`;
  - `asTeamId` requires the caller to captain it (403);
  - the opponent may not be the caller's own side (422);
  - a player opponent resolves through `ensure_local_users` (422 if unknown);
  - **`rematchOf`:** the caller must be a side of a `completed` challenge; the opponent defaults to the other side;
  - **title:** the default is `"{challenger} vs {opponent}"`, prefixed `"Rematch: "` for rematches, and an open challenge uses its `title`;
  - notify the opponent's representative (`"challenge_received"`).
- **`GET /v1/challenges?q&sport&level&from&to&status`:**
  - `open` challenges from others, plus the caller's own in every status except `disputed` for non-sides;
  - `q` matches the title, venue name or area;
  - `from`/`to` are inclusive dates;
  - ordered by date;
  - at most 100.
- **`GET /v1/challenges/{id}`:** visible when it is `open`, or the viewer is a member of a side. Otherwise 404.
- **`GET /v1/me/challenges?status=`:** mine, ordered by date.
  - `status` may be one value, comma-separated values, or `active` (= `pending,upcoming,disputed`, as plan 04 asks).
  - With no `status`, it returns every status except `declined`.
- **`GET /v1/me/challenges/recent?limit=`** (default 10, max 50): mine and `completed`, newest first.

- [ ] **Step 1: Failing tests:**
  - `test_create_direct_challenge_pending_and_notifies`;
  - `test_create_open_challenge_visible_in_search_to_others`;
  - `test_as_team_requires_captain_403` (IDOR on `asTeamId`);
  - `test_rematch_prefills_opponent_and_title`: the title starts with `"Rematch: "` and `rematchOf` is set;
  - `test_rematch_requires_being_a_side` → 403;
  - `test_search_filters_sport_level_dates`;
  - `test_detail_hidden_for_strangers_unless_open` (IDOR);
  - `test_recent_newest_first_limited`.
  - `test_me_challenges_active_alias`: `status=active` returns pending, upcoming and disputed, but not completed.
  - `test_flags_for_invited_side`: the opponent's captain sees `mySide == "opponent"` and `canRespond is True`; the challenger sees `canRespond is False`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Regenerate `sports/0001`.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Challenges: create, rematch, search, mine, recent".

### Task 14: Challenges: accept, decline, and results both sides agree on

**Files:** Modify `apps/sports/challenges.py`, `apps/sports/views.py` (`ChallengeAcceptView`, `ChallengeDeclineView`, `ChallengeResultView`) and `config/api_urls.py`. Test: `apps/sports/tests/test_challenge_results.py`.

**Interfaces:**
- **`POST /v1/challenges/{id}/accept {asTeamId?}`:**
  - **`pending`:** the opponent's representative only (otherwise 403; a stranger who cannot see it gets 404) → `upcoming`.
  - **`open`:** any signed-in user who is not on the challenger side. With `asTeamId` they must captain a team of the same sport, which becomes `opponent_team`; otherwise the caller becomes `opponent_user`. Status → `upcoming`.
  - Any other status gives 409 `CONFLICT`. Notify the challenger (`"challenge_accepted"`).
- **`POST /v1/challenges/{id}/decline`:** `pending` only, by the opponent's representative → `declined`.
- **`POST /v1/challenges/{id}/result {outcome: win|loss|draw, score?}`:**
  - allowed for the representative of either side;
  - status `upcoming|disputed`, and `date <= today` (otherwise 409 `TOO_EARLY`);
  - it upserts that side's `ChallengeReport`;
  - **when both sides have reported:**
    - consistent (win/loss or draw/draw) → `completed`;
    - otherwise → `disputed`, and both representatives are notified (`"challenge_disputed"`);
  - re-reporting while `disputed` can resolve it;
  - nothing is sent to profiling (owner decision 9).
- **Visibility:** `disputed` challenges are excluded from `GET /challenges`; `GET /challenges/{id}` and `me/*` show them only to members of a side.

- [ ] **Step 1: Failing tests:**
  - `test_accept_pending_by_opponent_captain`; `test_accept_by_stranger_404`; `test_accept_open_as_team`; `test_decline_only_pending`;
  - `test_result_counts_when_both_agree`: the challenger reports `win` "112/4 vs 98/9" and the opponent reports `loss` → `completed`. The challenger's view has `result == {"outcome":"win","score":"112/4 vs 98/9"}` and the opponent's view has `result.outcome == "loss"`.
  - `test_disagreement_becomes_disputed_and_private`: both report `win` → `disputed`. A third user's `GET /v1/challenges` does not contain the id, and `GET /v1/challenges/{id}` → 404.
  - `test_result_by_non_side_403`; `test_result_before_date_409`.
  - `test_awaiting_opponent_state`: after only the challenger reports, the challenger sees `resultState == "awaiting-opponent"` and `canReport is False`; the opponent sees `canReport is True`.
  - `test_accept_decline_result_return_challenge`: each response body has `id` and `status`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Challenge accept/decline and two-sided results with disputes".

### Task 15: Lineup editing, score outbox to profiling, and the score proxy

**Files:**
- Create:
  - `apps/sports/score_sync.py` (imported in `SportsConfig.ready()` so the handler registers);
  - `apps/sports/tests/test_score_sync.py`.
- Modify:
  - `apps/sports/models.py` (`Match`): add `profiling_payload_hash = CharField(64, blank=True)`. `profiling_match_id` already exists from Task 6.
  - `apps/sports/views.py`:
    - `MatchVerifyView` calls `enqueue_match_result(m)` inside its transaction;
    - add `MatchLineupsView`, `MatchVoidView` and `PlayerScoreView`.
  - `config/api_urls.py`: `matches/<id>/lineups`, `matches/<id>/void`, `players/<id>/score`.
  - Settings: `PROFILING_URL`, `PROFILING_API_KEY`, `PROFILING_SPORTS` (comma list, default `cricket,football,badminton`).

**Interfaces** (the contracts' "Match results from the tournament backend" section, as updated):
- **`match_result_payload(m) -> dict | None`**, exactly the contracts' body:

  ```json
  {"externalMatchId": m.id, "sport": m.tournament.sport, "kind": "TOURNAMENT",
   "tournamentId": m.tournament_id,
   "playedAt": "<first event 'at', else scheduled_at, ISO UTC>",
   "participants": [{"player": {"userId": uid, "displayName": User.display_name}, "team": "home|away"}],
   "result": {"winningTeam": "home|away"} | {"isDraw": true}}
  ```

  - The players are the lineup's user ids (`m.lineups`, otherwise `default_lineup` of each entrant), with only ids that exist as local users.
  - It returns `None` when the engine winner is `None`, or when either side has no players.
- **`enqueue_match_result(m) -> None`:**
  - When `m.tournament.sport` is not in `PROFILING_SPORTS`, it logs at INFO `"profiling: skipping <match id>, sport <sport> not rated"` and returns.
  - When the payload is `None`, it returns.
  - Otherwise it calls `enqueue("profiling.match_result", payload, f"match:{m.id}")`.
- **`enqueue_match_void(m) -> None`:** calls `enqueue("profiling.match_result", {"externalMatchId": m.id, "status": "VOID"}, f"match:{m.id}")`, but only when `m.profiling_match_id` is set; if nothing was ever posted, there is nothing to void.
- **`payload_hash(payload) -> str`:** sha256 of `json.dumps(payload, sort_keys=True, separators=(",", ":"))`.
- **`@handler("profiling.match_result") deliver_match_result(payload) -> None`.** Every call sends `X-Api-Key: PROFILING_API_KEY`, and `reason` is `"Corrected in Mera Maidaan tournaments"`. The steps are:
  1. **VOID payload:** `PATCH {PROFILING_URL}/v1/matches/{profiling_match_id}` with `{reason, status: "VOID"}`; store the hash `"void"`.
  2. **Unchanged:** when `profiling_match_id` is set and `payload_hash(payload) == profiling_payload_hash`, return without a call, because each PATCH re-runs scoring.
  3. **First post:** with no `profiling_match_id`, `POST {PROFILING_URL}/v1/matches`, then store `profiling_match_id = response["id"]` (`mat_…`).
     - On **201**, store the hash and stop.
     - On **200** (it already existed and profiling never changes it on re-post), continue to step 4.
  4. **Correction:** `PATCH {PROFILING_URL}/v1/matches/{profiling_match_id}` with `{reason, result, participants, playedAt, status: "FINAL"}`, then store the hash.

  A non-2xx response raises, which causes a retry. The match row is updated with `Match.objects.filter(pk=…).update(...)`.
- **`PUT /v1/matches/{id}/lineups {home: [userId], away: [userId]}`:**
  - **Before verification:** the organiser or a scorer (`match_viewer(...)["canScore"]`).
  - **After verification:** staff only (`IsStaff`). It calls `enqueue_match_result` again, which produces a correction.
  - Every id must be in that side's `entrant.member_ids` (otherwise 422 `fields.home|away`).
  - It returns `match_card`.
- **`POST /v1/matches/{id}/void {reason}`:** staff only, verified matches only.
  - Sets `status=abandoned`, logs to the audit trail, and calls `enqueue_match_void`.
  - This is how the contracts' "voided or abandoned verified match" happens, because verified matches are otherwise locked.
- **`GET /v1/players/{id}/score?sport=`** (signed-in):
  - proxies `GET {PROFILING_URL}/v1/profiles/users:{id}/score?sport=` with the key;
  - a 2xx response is returned as `data`;
  - 404 is passed through as `NOT_FOUND`;
  - any other failure gives 502 `UPSTREAM_UNAVAILABLE`.
  - `id` must match `^usr_[a-z0-9]{16}$` (otherwise 404), which stops path injection.

- [ ] **Step 1: Failing tests:**
  - `test_verify_enqueues_contract_payload`:
    - setup: football; entrants with `member_ids` `[a,b,c]` and `[d]`; lineup home `[a,b]` (c sat out); home wins 2–1.
    - After verify there is one `OutboxMessage`: `topic == "profiling.match_result"`, `dedupe_key == f"match:{m.id}"`.
    - The payload equals the dict built with `tournamentId == t.id`, `{"userId":a,…}` and `{"userId":b,…}` (home), and `{"userId":d,…}` (away), with `result == {"winningTeam":"home"}`. `c` is not in the participants.
  - `test_draw_payload`: football 1–1 → `result == {"isDraw": True}`.
  - `test_unrated_sport_not_enqueued`: a verified volleyball match → 0 outbox rows, and `assertLogs("apps.sports.score_sync", "INFO")` contains `"not rated"`.
  - `test_no_winner_no_outbox`: a cricket match ended with `match_end` before a result → verify returns 200 and there are 0 outbox rows.
  - `test_handler_posts_then_patches_only_on_change` (patch `request_json`):
    - The first `deliver_due()` sends `POST http://localhost:3000/v1/matches` with `X-Api-Key: mm-tournament-dev-key` and gets 201 `{"id":"mat_1"}`, so `profiling_match_id == "mat_1"`.
    - Re-enqueueing the same payload and delivering makes **no** HTTP call.
    - A staff lineup PUT that removes `b`, then `deliver_due()`, sends `PATCH http://localhost:3000/v1/matches/mat_1` whose body has `status == "FINAL"` and the new participants.
  - `test_repost_200_falls_through_to_patch`: POST returns 200 `{"id":"mat_9"}` → one PATCH to `/v1/matches/mat_9`.
  - `test_staff_void_patches_void`: a delivered match, then `POST /v1/matches/{id}/void` (staff) and `deliver_due()` → the PATCH body has `status == "VOID"`. A non-staff caller → 403.
  - `test_verify_succeeds_when_profiling_down`: `request_json` raises → verify is 200 and the row stays undelivered with `attempts == 1`.
  - `test_lineups_put_by_player_403`; `test_lineup_id_not_in_squad_422`.
  - `test_player_score_proxy`: 200 passthrough; 404 → `NOT_FOUND`; a bad id format → 404 without an upstream call.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Regenerate `sports/0001`.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Verified results to profiling via outbox (lineup players, rated sports only); corrections and void".

### Task 16: WebSocket tickets replace `?token=`

**Files:**
- Create: `apps/realtime/tickets.py`, `apps/realtime/views.py` (`TicketView`).
- Modify:
  - `apps/realtime/auth.py`: `JwtAuthMiddleware` becomes `TicketAuthMiddleware`; `?token=` and the Authorization header are no longer read.
  - `config/asgi.py`.
  - `config/api_urls.py`: `realtime/ticket`.
  - `apps/realtime/tests.py`.
  - The `MatchDetailView` docs string.

**Interfaces:**
- **`issue_ticket(user_id: str) -> str`:** `secrets.token_urlsafe(32)`, stored with `cache.set(f"wst:{t}", user_id, 60)`.
- **`consume_ticket(ticket: str) -> str | None`:** a `get` followed by `cache.delete(key)`. It is single-use: return the user id only if `delete` returned True.
- **`POST /v1/realtime/ticket`:** signed-in only, throttle scope `ws_ticket` at 30/min → `{ticket, expiresInSec: 60}`.
- **WebSocket URL:** `ws/matches/{id}?ticket=…` (optional; guests connect without one) and `ws/me?ticket=…` (required).
- Redis is required for tickets when there is more than one worker; README notes this.

- [ ] **Step 1: Failing tests** (`TransactionTestCase`):
  - `test_user_channel_with_ticket`: connects, and a `notification.created` relay is received.
  - `test_ticket_is_single_use`: a second connect with the same ticket closes with code 4401.
  - `test_query_token_no_longer_accepted`: `ws/me?token=<valid make_token>` closes with 4401.
  - The existing guest-match and origin tests stay.
- [ ] **Step 2:** Run `python manage.py test apps.realtime`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Short-lived single-use WebSocket tickets; ?token= removed".

### Task 17: Hardening (throttles, authorisation sweep, prod start checks, CORS and hosts, pip-audit)

**Files:**
- Modify:
  - `config/settings.py`;
  - `config/api_urls.py`, unmounting: `tournaments/<id>/participants`, `tournaments/<id>/teams`, `tournaments/<id>/announcements*`, `tournaments/<id>/referees`, `referees`, `me/referee*`, `referee-assignments/*`, `matches/<id>/referee`, `matches/<id>/scorers/me` (the models stay);
  - organiser views (`TournamentDetailView.put`, `EntrantsView`, `PhaseView`, `FixturesView`, `RegistrationsView.get`, `RegistrationPaidView`, `MatchDetailView.patch`) use `IsTournamentOrganiser`;
  - `EntrantsView.get` becomes organiser-only.
  - `requirements-dev.txt`: add `pip-audit==2.9.0`.
- Create: `apps/core/test_security.py`.

**Interfaces:**
- **`REST_FRAMEWORK`:**
  - `DEFAULT_THROTTLE_CLASSES = [AnonRateThrottle, UserRateThrottle]`;
  - rates `anon` 120/min, `user` 600/min, `ws_ticket` 30/min, `invite_accept` 20/hour (the last on `InviteAcceptView`);
  - the counters use the default cache, which is Redis when `REDIS_URL` is set.
- **Prod checks** (`APP_ENV == "prod"`), each raising `ImproperlyConfigured` with the setting's name:
  - `DEBUG` on;
  - `PAYMENT_GATEWAY == "test"`;
  - `SECRET_KEY` unset;
  - `TEST_GATEWAY_SECRET` set to its dev default while the gateway is test;
  - `MM_USERS_API_KEY == "mm-tournament-users-dev-key"`;
  - `PROFILING_API_KEY == "mm-tournament-dev-key"`;
  - `MM_USERS_PUBLIC_KEY` empty while `MM_USERS_JWKS_URL` does not start with `https://`.
- **CORS and hosts:**
  - `CORS_ALLOWED_ORIGINS` and `ALLOWED_HOSTS` come from env.
  - **When `DEBUG` is on,** also allow:
    - origins `http://localhost:8081` and `http://localhost:19006`;
    - `CORS_ALLOWED_ORIGIN_REGEXES = [r"^http://(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$"]`;
    - `ALLOWED_HOSTS +=` the machine's LAN IPv4 addresses (`socket.gethostbyname_ex(socket.gethostname())[2]`) plus `10.0.2.2`.
  - **When `DEBUG` is off,** none of these are added.

- [ ] **Step 1: Failing tests:**
  - `test_anon_throttle_applies`: with the anon rate overridden to `2/min`, the third `GET /v1/tournaments` returns 429 `RATE_LIMITED`.
  - `test_prod_refuses_dev_keys`: a subprocess like the one in Task 9, with `MM_USERS_API_KEY=mm-tournament-users-dev-key`, exits non-zero and names `MM_USERS_API_KEY`.
  - `test_prod_refuses_debug`.
  - `test_lan_origin_only_in_debug`: settings are imported in a subprocess with `DEBUG=false` → `CORS_ALLOWED_ORIGIN_REGEXES == []`.
  - **The IDOR table:** for each kept object endpoint, a second signed-in user gets 403 or 404:
    - `PUT /tournaments/{id}`, `POST /tournaments/{id}/entrants`, `GET /tournaments/{id}/entrants`, `GET /tournaments/{id}/registrations`;
    - `POST /tournaments/{id}/phase`, `POST /tournaments/{id}/fixtures`;
    - `POST /registrations/{id}/decision`, `POST /registrations/{id}/paid`, `POST /registrations/{id}/cancel`, `POST /registrations/{id}/confirm`;
    - `PATCH /matches/{id}`, `POST /matches/{id}/events`, `POST /matches/{id}/events/undo`, `POST /matches/{id}/verify`, `PUT /matches/{id}/lineups`, `POST /matches/{id}/void`;
    - `POST /me/notifications/read` with another user's ids (they stay unread).
  - `test_unmounted_routes_404`: `/v1/referees` and `/v1/me/clubs`.
  - `test_public_views_have_no_write_methods`: `POST /v1/home` → 405.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run:
  - `python manage.py test apps` → PASS;
  - `ruff check .` → clean;
  - `pip-audit -r requirements.txt` → no high-severity findings. Fix any by bumping the pin, and list the rest under README "Security".
  - `DEBUG=false APP_ENV=prod SECRET_KEY=<50 chars> ALLOWED_HOSTS=api.example.com PAYMENT_GATEWAY=razorpay MM_USERS_API_KEY=x PROFILING_API_KEY=y MM_USERS_JWKS_URL=https://users.example.com/.well-known/jwks.json python manage.py check --deploy` → no errors.
- [ ] **Step 5:** Commit: "Throttles, permission classes, IDOR coverage, prod start checks, CORS/hosts".

### Task 18: Demo seed

**Files:** Create `apps/sports/management/commands/seed_demo.py` and `apps/sports/tests/test_seed.py`.

**Interfaces:**
- **`python manage.py seed_demo`** is idempotent: fixed ids and `update_or_create`. It refuses unless `DEBUG` is on or `--force` is given.
- **Users** (local thin rows, using exactly plan 01's ids):

  | Id | Display name | Notes |
  |---|---|---|
  | `usr_demoorganiser001` | "Meera Organiser" | |
  | `usr_demoplayer000001` … `usr_demoplayer000012` | placeholder names | |
  | `usr_demominor0000001` | "Riya T." | |
  | `usr_demoadmin0000001` | "MM Admin" | `is_staff=True` |

  The names are overwritten by the token `name` claim on first sign-in.
- **Tournaments:** 10 with ids `trn_demo_<slug>`, copied from the mobile mock's `DB` (name, sport, venue and coordinates, fee, `fee_unit`, `entry_mode`, squad, prize pool and split, level, rules, `format_label`), with dates relative to today.
  - **Organiser:** `usr_demoorganiser001`, except two that are MM-run (`organizer_user=None`).
  - **Plus** one `live` football tournament with a live match (so Home shows a live card), and one `completed` knockout cricket tournament in which `usr_demoplayer000001`'s team "Kakkanad Strikers" won the verified final.
- **Teams:** "Kakkanad Strikers" (cricket; captain player 1, members players 1–11), "Vyttila FC" (football; captain player 1, 4 members) and 6 other teams from the mock `TEAMS`, captained by players 2–7.
- **Registrations for player 1:** one `confirmed` singles entry (Shuttle Hub Open), and one `squad-short` team entry (Vyttila Hub T20, 6 of 11).
- **Challenges:** 2 `open`, 1 `upcoming`, 1 `pending` and 2 `completed` involving player 1's teams.
- **Promos:** 3 (`event` × 2 linked to tournaments, `offer` × 1).
- **No** outbox rows, **no** payments over a real gateway: seeded paid registrations get `Payment(gateway="test", status="paid")`.

- [ ] **Step 1: Failing test** `test_seed_demo_idempotent`: run it twice → the same counts (`User` = 15, `Tournament` = 12). `usr_demoplayer000001` has one `completed` entry with `result.place == 1` through `GET /v1/me/registrations?status=completed`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `python manage.py test apps`. Expected: PASS.
- [ ] **Step 5:** Commit: "Demo seed using the shared mm-users demo ids".

### Task 19: docker-compose, README, `.env.example`, CI and entrypoint

**Files:**
- Modify:
  - `docker-compose.yml`:
    - `db`: `postgres:17-alpine`, host port `5434:5432`, database `mm_tournaments`, volume `pgdata_tournaments`;
    - `redis` on `6379:6379` (the shared dev Redis; mm-users uses DB index 2);
    - `api` on `8000:8000` with `REDIS_URL=redis://redis:6379/1`, `MM_USERS_JWKS_URL=http://host.docker.internal:8001/.well-known/jwks.json`, `MM_USERS_URL=http://host.docker.internal:8001`, `PROFILING_URL=http://host.docker.internal:3000`, the dev keys, `PAYMENT_GATEWAY=test`, and `extra_hosts: ["host.docker.internal:host-gateway"]`;
    - `outbox`: same image, `command: python manage.py run_outbox --interval 5`;
    - `holds`: `command: python manage.py expire_holds --loop --interval 60`;
    - a header comment: "dev-only values".
  - `docker/entrypoint.sh`: `release` = `migrate` only (`seed_catalog` is gone).
  - `config/settings.py`: the default `DATABASE_URL` becomes `postgres://postgres:postgres@localhost:5434/mm_tournaments`.
  - `.env.example`: every setting used, including `DATABASE_URL=postgres://postgres:postgres@localhost:5434/mm_tournaments` and `REDIS_URL=redis://localhost:6379/1`. Remove the OTP, SMS, S3, JWT-lifetime and `DEFAULT_CITY_ID` lines.
  - `.github/workflows/ci.yml`:
    - remove `OTP_DEV_CODE`;
    - the prod-check step sets the env from Task 17;
    - add a `pip-audit -r requirements.txt` step.
  - `config/settings.py` `SPECTACULAR_SETTINGS["DESCRIPTION"]` and `TAGS`: the auth text (mm-users tokens) and realtime tickets.
  - `README.md` rewritten:
    - what this service is;
    - ports (8000, Postgres 5434, Redis DB 1);
    - "recreate your DB after pulling the trim" (the migration reset);
    - run steps (`docker compose up -d db redis`; `python manage.py migrate`; `seed_demo`; `runserver 0.0.0.0:8000`; `run_outbox`; `expire_holds --loop`);
    - getting a token (mm-users OTP with dev code 1234);
    - the endpoint table;
    - the "Security" section with pip-audit leftovers;
    - a note that `deploy/ec2` is out of date for this round.

- [ ] **Step 1:** Run `docker compose config`. **Expected:** it validates, and shows `5434:5432` and the services `db`, `redis`, `api`, `outbox` and `holds`.
- [ ] **Step 2:** Run `docker compose up -d db redis`, then `python manage.py migrate`, `python manage.py seed_demo`, and `python manage.py test apps`. **Expected:** the migrations apply to an empty database and all tests pass.
- [ ] **Step 3: Manual smoke.** Run mm-users from plan 01 on 8001 with `seed_users`, then:
  1. Sign in as `+919800000001` (OTP 1234) and use the access token.
  2. `GET /v1/tournaments?lat=10.0159&lng=76.3419&rangeKm=25` → items with `distanceKm`.
  3. `POST /v1/registrations`, then `POST /v1/registrations/{id}/confirm {"testOutcome":"success"}` → `confirmed`.
  4. As organiser, `POST /v1/matches/{id}/events` until the match finishes, then `/verify`.
  5. `python manage.py run_outbox --once` with profiling running → the row is delivered.
- [ ] **Step 4:** Commit: "Compose (5434, Redis db 1, outbox and holds workers), README, env example, CI".


---

## Addendum (cross-plan reconciliation, 2026-12-06)

**A1. Partner invites must be reachable from the app** (Task 10 and Task 12).
- `GET /v1/me/registrations?status=upcoming` must **also** return doubles registrations where the caller is the invited partner and the status is `partner-pending`.
- Each such row carries `partnerInvite: true`. For the registrant's own rows it is `false`.
- Test `test_upcoming_includes_partner_invite_for_partner` (Task 12):
  - the partner sees the row with `partnerInvite == True`;
  - after `POST /v1/registrations/{id}/partner-accept` the registrant's row status is `confirmed`.
- Plan 04 (addendum A1) adds the Accept button.

**A2. The `POST /v1/registrations` 201 body is `{registrationId, registration, paymentOrder}`.** Plan 04 reads `registration.status` to tell a free (`confirmed`) entry from a `waitlisted` one, so `registration` must never be omitted.
