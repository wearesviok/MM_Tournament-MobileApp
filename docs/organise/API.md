# Organise API (Phase 1–2)

The tournament-organising backend: organisations, members, venues, tournaments, MM review and MM services.
The app calls it through `src/services/organise.ts`. By default it runs in-app (`src/organise/server`) and saves to the device.
Set `EXPO_PUBLIC_ORGANISE_API_URL` to call a real server instead.

## Transport

Every endpoint is `POST {BASE}/organise/{name}`, or `POST {BASE}/organise/admin/{name}` for admin endpoints.

- Body: `{ "args": [...] }`. The arguments are the ones listed below, without `ctx`.
- Auth: `Authorization: Bearer <token>`. The server takes the user id from the token. MM Admin endpoints also need the `mm_admin` role in the token.
- Success: `{ "data": ... }`.
- Error: `{ "error": { "code", "message", "fields?" } }`, with these HTTP statuses:

| Code | HTTP | When |
|---|---|---|
| UNAUTHORIZED | 401 | No user |
| FORBIDDEN | 403 | Not a member, the role lacks the permission, or not an MM Admin |
| NOT_FOUND | 404 | Unknown id |
| VALIDATION | 422 | `fields` holds `{ path: message }`; tournament paths are `step.field` |
| ORG_NOT_VERIFIED | 403 | The organisation is not verified or is suspended: no create, submit or publish |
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
| addOrgDocument / removeOrgDocument | orgId, kind, file / docId | Only in `not_submitted` or `changes_required`. PDF, JPG or PNG, up to 10 MB. |
| submitOrganisation | orgId | Needs every required field plus the `authorisation` and `id_proof` documents |
| addMember | orgId, { userId, name, role } | Needs manage_members. Only an owner can add an owner. |
| updateMember | orgId, userId, role \| null | `null` removes the member |

Organisation status: `not_submitted → submitted → under_review → verified | changes_required | rejected`.
A verified organisation can then be `suspended`, and `reinstate` returns it to `verified`.

## Venues

| Endpoint | Args | Notes |
|---|---|---|
| listVenues | orgId, includeArchived? | |
| saveVenue | orgId, input, venueId? | New venues are `pending`. On a verified venue, changing the address, location, ownership or authorisation sends it back to `pending`. An external venue needs a booking or permission reference. |
| archiveVenue | orgId, venueId, archived | |

Venue verification (`pending | verified | rejected`) is separate from organisation verification.

## Tournaments

| Endpoint | Args | Notes |
|---|---|---|
| listOrgTournaments | orgId? | Summaries, with `phase` once published |
| getOrgTournament | id | Includes `requests` and `audit` |
| createTournament | orgId, { sport, name? } | Needs create_tournament and a verified organisation. The draft starts with the sport's defaults and the suggested schedule. |
| saveTournament | id, patch, step | `patch` holds whole sections. `venues` is ignored. Edits are free in `draft` and `changes_required`, and locked while submitted or under review. In `approved` or `published`, a change to a material field is logged with before and after values and sets `changesPendingReview`. |
| setTournamentVenues | id, [{ venueId, primary }] | The server stores a snapshot of each venue. Later edits to the venue don't change it. |
| validateTournament | id | Returns `{ step: { field: message } }` |
| submitTournament | id | Needs a verified organisation and no issues. Creates a service request per selected service. MM Organised also gets one `mm_organised` request, which stays `requested` until MM quotes it. |
| publishTournament | id | Only when `approved`. Needs the publish permission. |
| deleteDraft | id | Drafts only |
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
| adminQueue | – | Organisations, venues and tournaments waiting for review, approved tournaments to publish, and open service requests |
| adminReviewOrganisation | orgId, action, note | Actions: start_review, verify, request_changes, reject, suspend, reinstate. A note is required for request_changes, reject and suspend. |
| adminReviewVenue | venueId, 'verify' \| 'reject', note | |
| adminGetTournament | id | The tournament, the live venues next to the snapshots, and the rule issues |
| adminReviewTournament | id, action, note, checklist | `approve` needs every item of `REVIEW_CHECKLIST`, a verified organisation and no rejected venue. `clear_changes` accepts the changes made after approval. |
| adminPublishTournament | id | Publish on the organisation's behalf |
| adminUpdateServiceRequest | requestId, { status, quote?, assignee?, note? } | Allowed moves: requested → quotation_sent (needs a quote) → [organisation accepts] → confirmed → assigned (needs an assignee) → in_progress → completed. Cancel is allowed before in_progress. |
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
