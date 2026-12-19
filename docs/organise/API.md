# Organise API (Phase 1–2)

The tournament-organising backend: organisations, members, venues, tournaments, MM review and MM services.
The rules are in `src/organise/server`. `server/organise` serves them to every phone; the app calls it through `src/services/organise.ts`.

## The server

`pnpm organise:server` (needs [Bun](https://bun.sh) and `mm-users` running) listens on port 8002, where the app looks for it by default.

| Setting | Default | |
|---|---|---|
| PORT | 8002 | |
| ORGANISE_DB | `.organise/organise.db` | One SQLite file: the data, and the uploaded photos and papers. Back it up; it holds ID papers, so keep it private. |
| MM_USERS_JWKS_URL | `http://localhost:8001/.well-known/jwks.json` | The keys that sign access tokens |
| ORGANISE_PUBLIC_URL | the address the request came to | Used in photo links. Set it behind a proxy. |
| ORGANISE_ALLOW_MOVE | off (`pnpm organise:server` turns it on) | Phones bring the tournaments they saved before this server existed, with their status as it was. **Development only: leave it off in production.** |

**Mock data** is kept apart: `pnpm organise:mock` runs the same server with made-up clubs and tournaments (`server/organise/mock.ts`)
in memory. It never opens the real database, takes no phone's old tournaments, and is cleared when it stops. Stop one before starting
the other: both use port 8002. The mock club belongs to the demo organiser, +919800000902.

Run one copy of it: it answers one call at a time and keeps the data in memory, saving each change before it answers.
The app uses `EXPO_PUBLIC_ORGANISE_API_URL` for another address; `device` keeps Organise on the phone with no server (the tests do this).

## Transport

Every endpoint is `POST {BASE}/organise/{name}`, or `POST {BASE}/organise/admin/{name}` for admin endpoints.

- Body: `{ "args": [...] }`. The arguments are the ones listed below, without `ctx`.
- Auth: `Authorization: Bearer <token>`. The server takes the user id from the token. MM Admin endpoints also need the `admin` role in the token. `publishedTournaments` and `publicTournament` work signed out.
- Files: `POST {BASE}/organise/files` (multipart, `file`) returns `{ uri, mimeType, sizeBytes }` to use as a FileRef. The type is read from the file itself. Links are signed and end after 1–2 days; every answer carries fresh ones.
- Success: `{ "data": ... }`.
- Error: `{ "error": { "code", "message", "fields?" } }`, with these HTTP statuses:

| Code | HTTP | When |
|---|---|---|
| UNAUTHORIZED | 401 | No user |
| FORBIDDEN | 403 | Not a member, the role lacks the permission, or not an MM Admin |
| NOT_FOUND | 404 | Unknown id |
| VALIDATION | 422 | `fields` holds `{ path: message }`; tournament paths are `step.field` |
| ORG_NOT_VERIFIED | 403 | Create and submit need an organisation that is submitted, in review, changes required or verified (`ORG_CAN_PREPARE`). Publish needs verified. |
| INVALID_STATUS | 409 | The action is not allowed in the current status |
| LAST_OWNER | 409 | Would remove or demote the last owner |
| DUPLICATE_MEMBER | 409 | Already a member |

## Roles

| Role | manage_org | manage_members | manage_venues | create_tournament | publish |
|---|---|---|---|---|---|
| owner | ✓ | ✓ | ✓ | ✓ | ✓ |
| admin | ✓ | ✓ | ✓ | ✓ | ✓ |
| organiser | | | ✓ | ✓ | |
| viewer | | | | | |

## Organisations

| Endpoint | Args | Notes |
|---|---|---|
| myOrganisations | – | The organisations you belong to, with `myRole`, `permissions` and `members` |
| getOrganisation | orgId | Members only (MM Admin can also read) |
| saveOrganisation | input, orgId? | Without `orgId` it creates the organisation (`not_submitted`) and makes you its owner. Locked while submitted or under review. After verification, the name, type, registration number and representative can't be changed. |
| deleteOrganisation | orgId | Owner only. `INVALID_STATUS` while a tournament is published and not finished, or with MM (submitted, under review, approved, suspended), or when the organisation is suspended. Removes members, documents, contact details, checks and unsent tournaments, and archives its venues; the name stays on finished tournaments. One account can own up to 4 organisations (`saveOrganisation` without `orgId` then answers `CONFLICT`). |
| addOrgDocument / removeOrgDocument | orgId, kind, file / docId | Only in `not_submitted` or `changes_required`. PDF, JPG or PNG, up to 10 MB. |
| submitOrganisation | orgId | Needs every required field and the required documents. Opens both checks. |
| registerOrganisation | input, docs[{ kind, file }], orgId? | The one-screen registration: saves the organisation and its documents, and submits both checks. The registration certificate is optional for School, College / University and Other; the authorisation letter is always required (`Upload the <document> to continue`). With `representative.self` the signed-in user is the representative and needs no separate ID. |
| addMember | orgId, { userId, mmId?, name, role } | Needs manage_members. Only an owner can add an owner. |
| updateMember | orgId, userId, role \| null | `null` removes the member |

Organisation status: `not_submitted → submitted → under_review → verified | changes_required | rejected`.
MM runs two separate checks (`organisation_verifications`): `organisation` and `representative`, each
`pending → in_review → verified | changes_required | rejected`. The organisation status follows them: verified only when both are.
While they are open the organisation can create and submit tournaments, but not publish.

## Profile › Organiser accounts and notifications

| Endpoint | Args | Notes |
|---|---|---|
| organiserAccounts | – | `GET /organiser/accounts`. Only the accounts the caller has: their individual organiser profile, then each organisation they belong to. Each has `status` (`verified`, `in_review`, `needs_changes`, `not_submitted`), `detail`, `checks` (organisation details, representative, registration certificate when required, authorisation letter; each `ok`, `wait` or `bad`), `verifiedAt`, the reviewer's `note`, `fix` (the field to highlight on "Fix and resubmit") and `canManage`. |
| replaceOrgDocument | orgId, kind, file | Swap the registration certificate or authorisation letter while the organisation is in review ("Update documents"). Needs manage_org. MM checks the new file with the review. |
| notificationPrefs / setNotificationPrefs | – / { verificationUpdates } | Profile › "Verification updates", on by default. When off, verification events are not sent (in-app or push). |

Notification events (`AppNotification.event`, with `tone` `ok`, `wait`, `info` or `bad` for the list icon):

| Event | Title / body | Link |
|---|---|---|
| org_submitted | Organisation sent for verification / Usually 1–2 working days. We will let you know. | /profile |
| org_verified | <org> is verified / Your tournaments can now go live once approved. | /profile |
| org_needs_changes | <org> needs a change / the reviewer's reason | /profile |
| identity_verified / identity_failed | Identity verified / Identity not verified | /profile |
| tournament_check_passed | Tournament details approved / <tournament> passed the details check. | the tournament |
| venue_check_update, quotation_sent, tournament_approved, tournament_needs_changes | – | the tournament or request |

All except quotation_sent are verification events, which the switch can turn off.
The app shows new notifications as phone notifications and asks for push permission after the first submission, not on app
start. In-app mode raises them as local notifications. A real server sends them through Expo push to the tokens in
`push_tokens`.

## Profile › My tournaments

| Endpoint | Args | Notes |
|---|---|---|
| myTournaments | – | `GET /me/tournaments`. Every tournament the caller organises, plus those their team is entered in: `[{ id, name, role: 'organiser' \| 'player', teamName, sport, startDate, endDate, status }]`. `status` is one of `draft`, `in_review`, `quotation_sent`, `needs_changes`, `approved`, `registered`, `confirmed`, `published`, `live`, `completed`. Sorted live and upcoming first, then in review, then drafts, then completed. When the caller both organises and plays in a tournament, it appears once, as organiser. |

The Tournaments tab is Explore only. Profile shows the first three rows; "See all" opens `/profile/tournaments`
(`meramaidaan://profile/tournaments`) with All · Organising · Playing filters. The old `/my-tournaments` link redirects there.
In this build, registrations made through Explore come from the tournaments service and the app merges them in. A real
`/me/tournaments` returns them too.

## Help & support

Any signed-in user (not only organisers). People read and write **only their own** requests: another person's id answers 404, so ids can't be probed. Attachments are private: stored outside the public bucket and returned as short-lived signed URLs in `uri`.

| Endpoint | Client name | Notes |
| --- | --- | --- |
| `GET /support/requests` | `supportRequests` | The caller's requests, newest activity first: `{ id, number, topic, about, status, title, unread, … }`. `title` = first line of the first message. |
| `GET /support/unread` | `supportUnread` | Support replies not opened yet, across all requests (Profile's "<n> replies" pill). |
| `GET /support/about-options` | `supportAboutOptions` | The caller's tournaments, teams and matches for "About". |
| `POST /support/requests` | `createSupportRequest` | `{ topic, about, body, attachments, diagnostics }`. Body 1–1000 characters; up to 3 images (JPG/PNG/WEBP/HEIC), 5 MB each. `diagnostics` (app version, OS, phone model, last screen) is kept for `topic: 'problem'` only and dropped otherwise. **5 new requests per user per hour** → `429 RATE_LIMITED`. |
| `GET /support/requests/:id` | `supportThread` | The request and its messages. |
| `POST /support/requests/:id/read` | `markSupportRead` | Sets `last_read_at`: its replies stop counting as unread. |
| `POST /support/requests/:id/messages` | `replySupportRequest` | The user's reply. Status → `sent`; replying to a closed request reopens it. |
| `POST /support/requests/:id/close` | `closeSupportRequest` | "Yes, close it". |
| `GET /organise/admin/support` | `adminSupportRequests` | MM support: every request, `sent` first. |
| `GET /organise/admin/support/:id` | `adminSupportThread` | With the person's name. |
| `POST /organise/admin/support/:id/messages` | `adminSupportReply` | Status → `replied`; notifies `support_reply` ("Support replied" / first line of the reply → `/support/:id`). |
| `POST /organise/admin/support/:id/close` | `adminSupportClose` | Status → `closed`; notifies `support_closed` ("Request closed" / "Reply if you still need help."). |

Statuses: `sent` (waiting for Mera Maidaan) · `replied` · `closed`. Support notifications are always sent: Profile's "Verification updates" switch does not cover them. Deep links: `meramaidaan://support`, `meramaidaan://support/<id>`.

## Individual organisers

| Endpoint | Args | Notes |
|---|---|---|
| myIndividualProfile | – | Your profile, or `null` |
| saveIndividualProfile | input & { phone? } | Name, photo, email, address, district, local body. The phone is the verified login number. |
| verifyIdentity | 'digilocker' \| 'upload', file? | DigiLocker verifies at once (stub); an upload is `pending` until MM reviews it |
| createIndividualTournament | { sport, name? } | Needs a profile with identity verified or uploaded (`Verify your identity to continue`). Always `mm_managed`. |
| signAgreement | requestId | After accepting the quotation. Moves the MM Managed request to `confirmed`. |
| askAboutQuotation | requestId, text | Sends the question to MM Admin |

An individual is not an organisation. Their tournaments use `organiser: { kind: 'individual', profileId }` and are planned,
approved, published and run by Mera Maidaan only: the individual can't publish, book officials or run operations.
Request stages (`REQUEST_STAGES`): draft → submitted → under review → quotation sent → awaiting confirmation → confirmed →
in preparation → live → completed. It is never confirmed before both the quotation and the agreement are accepted.
A verified organisation can then be `suspended`, and `reinstate` returns it to `verified`.

## Venues

| Endpoint | Args | Notes |
|---|---|---|
| listVenues | orgId, includeArchived? | |
| saveVenue | orgId, input, venueId? | New venues are `pending`. On a verified venue, changing the address, location, ownership or authorisation sends it back to `pending`. An external venue needs a booking or permission reference. |
| archiveVenue | orgId, venueId, archived | |
| suggestedVenues | sport, orgId?, dates? {start, end, exceptId?} | Step 1's cards: your saved venues first (`saved`), then MM-listed venues for the sport, nearest to your district first (`km`). Without orgId, the individual's venues. With dates, venues another submitted / approved / published tournament uses on any of those days are left out ("free on your dates"). |
| generatePoster | {name, sport, startDate, endDate, venue, variant, text?} | Step 1's "Create AI poster": a 16:9 poster (SVG data URI, `image/svg+xml`) from the tournament's details. `variant` gives a new look (Regenerate); `text` {title, tagline} is the organiser's own wording. Saved only when the tournament is saved with `basics.poster` and `basics.posterSource: 'ai'`. Today a template renderer; an image model can replace it behind the same call. |
| quickVenue | { name, address, pin, location, permission, letter }, sport, orgId? | "Enter a venue myself": saved to your venues as `pending` for MM verification. City and district come from the PIN. `permission: "permission"` needs the letter (`VALIDATION`, field `letter`). |

Venue verification (`pending | verified | rejected`) is separate from organisation verification.

## Tournaments

| Endpoint | Args | Notes |
|---|---|---|
| listOrgTournaments | orgId? | Summaries, with `phase` once published |
| getOrgTournament | id | Includes `requests` and `audit` |
| createTournament | orgId, { sport, name? } | Needs create_tournament and an organisation in `ORG_CAN_PREPARE`. The draft starts with defaults that pass validation: the sport's format, ~45 days out, registration open on approval and closing 4 days before, free entry, standard rules, MM terms and cancellation policy. |
| saveTournament | id, patch, step | `patch` holds whole sections. `venues` is ignored. Edits are free in `draft` and `changes_required`, and locked while submitted or under review. In `approved` or `published`, a change to a material field is logged with before and after values and sets `changesPendingReview`. |
| setTournamentVenues | id, [{ venueId, primary }] | The server stores a snapshot of each venue. Later edits to the venue don't change it. |
| validateTournament | id | Returns `{ step: { field: message } }` |
| submitTournament | id | Needs no issues, an organisation in `ORG_CAN_PREPARE` (or an individual with identity verified or uploaded). Creates a service request per selected service, plus one `mm_organised` or `mm_managed` request for those models, which stays `requested` until MM quotes it. |
| publishTournament | id | Only when `approved`, with the publish permission, both tournament checks passed (tournament details, venue & services) and the organisation verified: `canPublish` on the view. The tournament's `checks` hold only those two; the organisation's own verification is shown in Profile. MM Organised ("We run it") also needs the quotation accepted and the agreement signed. Publishing opens registration on `schedule.regOpen`, or now if that date has passed ("On approval"). Individuals can’t publish. |
| deleteDraft | id | Drafts only |
| deleteTournament | id | Drafts, and ones that were refused or withdrawn. Its entries, matches and requests go with it |
| requestWithdrawal | id, note | Submitted, approved or published (not finished) tournaments: the organiser says why (5+ characters) and Mera Maidaan decides |
| cancelWithdrawal | id | Takes the request back |
| respondToServiceRequest | requestId, 'accept' \| 'cancel' | Accept a quotation, or cancel before MM confirms |
| publishedTournaments | – | Public. Published tournaments of verified organisations only, so a suspended organisation's tournaments are hidden. |

Tournament status: `draft → submitted → under_review → approved | changes_required | rejected`.
After approval: `approved → published`. Either can be `suspended`; `reinstate` restores it.
Approval and publishing are separate steps.

Schedule rules:
- Starts after today, within 365 days. Lasts at most 60 days.
- Registration opens on or after today, closes before the start, and opens before it closes.
- Team confirmation and squad deadlines fall between registration closing and the start.
- Fixtures are published between registration closing and the start date.
- Defaults are in `SCHEDULE_DEFAULTS`.

## MM Admin (`/organise/admin/*`)

| Endpoint | Args | Notes |
|---|---|---|
| adminQueue | – | Organisation checks, individual IDs, individual requests, organisations, venues and tournaments waiting for review, approved tournaments to publish, and open service requests |
| adminReviewOrganisation | orgId, action, note | Actions: start_review, verify, request_changes, reject, suspend, reinstate (applied to both checks). A note is required for request_changes, reject and suspend. |
| adminReviewCheck | checkId, action, note | One organisation check: start_review, verify, request_changes, reject |
| adminReviewIdentity | profileId, 'verify' \| 'reject', note | An individual's uploaded ID |
| adminMarkAgreement | requestId | Marks an MM Managed agreement received (as if signed) |
| adminReviewVenue | venueId, 'verify' \| 'reject', note | |
| adminGetTournament | id | The tournament, the live venues next to the snapshots, and the rule issues |
| adminReviewTournament | id, action, note, checklist | `approve` needs every item of `REVIEW_CHECKLIST` and no rejected venue; for individuals also a verified identity and a confirmed MM Managed request (quotation and agreement accepted). `reject` on an individual's request sends it back as `changes_required` so they can resubmit. `clear_changes` accepts the changes made after approval. |
| adminReviewWithdrawal | id, `accept` or `keep`, note | Accept: status `withdrawn`, hidden from players, open service requests cancelled, registered teams told. Keep: a note is required |
| adminPublishTournament | id | Publish on the organisation's behalf |
| adminUpdateServiceRequest | requestId, { status, quote?, assignee?, note? } | Allowed moves: requested → quotation_sent (needs a quote: amount, note, scope?, validUntil?) → [organiser accepts before validUntil] → confirmed → assigned (needs an assignee) → in_progress → completed. An `mm_managed` quote needs the tournament under review, and `confirmed` needs the signed agreement. Cancel is allowed before in_progress. |
| adminOrgAudit | orgId | |

Every change is written to the audit log: actor, time, action, note and field changes.

## Phase 3: Tournament operations

The organiser endpoints below need the `create_tournament` permission. Most of them work only on a published tournament.

| Endpoint | Args | Notes |
|---|---|---|
| orgDashboard | orgId | Counts: total, draft, pending, published, live, completed, teams registered, entries waiting |
| getOps | id | Everything for the dashboard: tournament, entries (pending first), matches, points table, announcements, media, complaints, analytics |
| reviewEntry | id, entryId, 'approve' \| 'reject', note | Approval is capped at `maxTeams` (`CONFLICT`). A note is required to reject. Locked once fixtures exist. The captain is notified. |
| markEntryPaid | id, entryId, paid | |
| updateSquad | entryId, players | The captain can edit until `squadDeadline`; organisers can edit until the tournament ends. Size is `min(playersPerTeam, teamSize)` to `max(squadSize, teamSize)`. Names must be unique. |
| withdrawEntry | entryId | Captain only, before fixtures exist |
| generateFixtures | id | Needs at least `max(2, minTeams)` approved entries. Can be regenerated until a match is played. Formats: league and round robin (`rounds` legs), knockout (byes go to the top seeds), and groups then knockout (snake-seeded groups). |
| updateMatch | id, matchId, { date, time, venueId, status, referee, scorer } | Status can be scheduled, upcoming, postponed or cancelled. A match is completed only by recording its result. Rescheduling notifies both teams. |
| updateLiveScore | id, matchId, { home, away, note } | Sets the status to `live` |
| recordResult | id, matchId, { score, winnerId, summary, confirm } | The score is the sport's unit per side, plus overs when the sport uses them. If scores are level, a winner is needed in knockouts and in sports without draws. A result saved without `confirm` stays provisional and doesn't count yet. |
| confirmResult | id, matchId | Confirmed results update the table and open the next knockout round, which is created automatically |
| postAnnouncement | id, text | Sent to every confirmed team |

**Points table:** each sport's config sets the points for a win, draw or loss and the tie-break, either net run rate (from overs), score difference, or score ratio. The core code has no sport-specific rules.

**Match statuses:** scheduled, upcoming, live, completed, postponed, cancelled.

## Phase 4: Public tournament experience

| Endpoint | Args | Notes |
|---|---|---|
| publicTournament | id | Shown only for published tournaments of verified organisations. Members and MM can preview other states. Returns the details, approved teams, matches, table, announcements, media, the caller's own entry, and whether they can register. |
| registerEntry | id, { kind, name, phone, players } | Registration must be open, the entry type must match the tournament, there must be space, and it's one entry per account. The organisers are notified. |
| myEntries | – | The caller's registrations (the "Playing" list) |
| fileComplaint | id, { subject, text, matchId? } | Goes to MM Admin. The organiser sees the count but not who filed it. |
| myNotifications / markNotificationsRead | – / ids? | In-app notifications. They're sent for: entry approved or rejected, new registration, fixtures, rescheduling, confirmed results, next knockout round, announcements, streams, MM decisions, quotations and assignments, and complaint outcomes. |

`publishedTournaments` now also returns `entriesCount` and `preview` (team initials), which Explore uses.

## Phase 5: Advanced services

| Endpoint | Args | Notes |
|---|---|---|
| listOfficials | { sport?, role? } | The MM-verified officials marketplace (`OFFICIALS` in config): referees, umpires, scorers, photographers and commentators, with rating, rate and area |
| bookOfficial | id, officialId, matchId? | Creates a service request carrying `officialId`, `officialRole` and `matchId`. It follows the usual quote and confirm steps. When MM marks it `assigned`, the official is set as the match's referee or scorer. |
| addMedia / removeMedia | id, { kind: photo \| highlight \| stream, title, url, matchId? } | Organisers, or MM through `adminAddMedia`. Shown on the public page. A stream notifies the confirmed teams. |
| adminMonitor | – | Live scoring and tournament monitoring: published tournaments, their live matches with scorers, unconfirmed results and open complaints |
| adminComplaints / adminResolveComplaint | – / complaintId, status, resolution | Resolving or dismissing needs an outcome, which is sent to the person who complained |
| adminAudit | entity? | The latest 150 audit entries |
| (analytics in getOps) | | Entries by status and by day, fill rate, fees collected, matches played and live, average and top score, MM service totals, open complaints |
