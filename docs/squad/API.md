# SQUAD API

The contract between the app (`src/services/squads.ts`) and the backend. Types: `src/squad/types.ts`. Reference implementation: `src/squad/server/server.ts`, tested in `__tests__/squad.test.ts`. Schema: `docs/squad/migrations/0001_squad.sql`.

**Transport.** If `EXPO_PUBLIC_SQUAD_API_URL` is set, the app calls these REST endpoints. Otherwise it uses the in-app reference server (in memory, seeded, reset on reload). Both run the same rules.

## Conventions

- **Auth.** Send `Authorization: Bearer <token>`. Every endpoint needs a signed-in user, with two exceptions:
  - the read-only discovery calls (`GET /squad/players`, `GET /squads`, `GET /squads/{id}`, `GET /squad/players/{id}`), where guests see public data only;
  - `GET /squad-invite/{token}`, the link preview.
- **Envelope.** Success is `{ "data": … }`. Failure is `{ "error": { "code", "message", "fields"? } }`, with the HTTP status from the table below.
- **Pagination.** Lists take `page` (1-based) and `pageSize` (max 50) and return `{ items, total, page, pageSize, nextPage }`.
- **Sorting.** Lists are always ranked within one sport: wins, then points, then most recently active. Ranks are null until there is a verified match, and sports are never mixed.
- **Stats.** Only results with `status = verified` count. Player points and team points are kept separate.
- **Race safety.**
  - Every membership write runs in one transaction that locks the squad row (`FOR UPDATE`) and takes an advisory lock on the user.
  - DB triggers re-check capacity, the 5-squad limit and the 3-sport limit.
  - `squad_member` has the primary key `(squad_id, user_id)`.

## Endpoints

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/squad/players?sport=…&state&district&city&position&availability&skill&q&page&pageSize` | anyone | `sport` is required. Private profiles are hidden. |
| GET | `/squad/players/{id}` | anyone | Privacy applies: `detailsVisible=false` hides stats, history and squads. A private profile returns 404 to anyone else. |
| GET | `/squad/players/{id}/invitable-squads` | user | Squads the caller can invite this player into. |
| POST | `/squad/me/opponent-chats` | user | `{id, name, initials}`. Opens or reuses the chat with the opposing team of a challenge. The backend adds that team's captain. |
| GET | `/squad/me/chats` | user | Messages page: every chat I am in, newest first, each marked `player`, `team` or `group`, with the last message and my unread count. |
| GET | `/squad/me/group-players?groupId=` | user | Connections I can add to a new group, or to a group I run. |
| POST | `/squad/groups` | user | `{name (2–40), userIds}`. Starts a group chat with at least 2 connections; I become its admin. |
| GET | `/squad/groups/{id}` | member | Name, admin and members (me first). |
| PATCH | `/squad/groups/{id}` | group admin | `{name}`. |
| PUT / DELETE | `/squad/groups/{id}/members/{userId}` | group admin | Add a connection / remove a member. Up to 50 members. Never puts together players who blocked each other, or an adult with a player under 18 they are not connected to. |
| POST | `/squad/groups/{id}/leave` | member | If the admin leaves, whoever joined first becomes admin. |
| POST | `/squad/players/{id}/message` | user | Opens or reuses a DM in Messages. Follows the player's message permission. |
| PATCH | `/squad/me` | user | `availability`, `location`, `privacy`. Only the player can set their own availability. |
| PUT | `/squad/me/avatar` | user | `{nameColor?, iconId?, photo?: null}`. Returns `UserAvatar`. `nameColor` must be one of the 8 name colours and `iconId` one of the built-in icons (else `VALIDATION`). Picking an icon clears the photo, and `photo: null` removes it. The name colour always stays. |
| POST | `/squad/me/avatar/photo` | user | Multipart, field `photo`. Must be a JPEG, PNG, WebP or HEIC image under 5 MB (else `VALIDATION`). The server crops it to a square, stores it at 256 px and clears the icon. |
| POST | `/squad/me/sports` | user | `{sport, position, skill}`. Returns `SPORT_LIMIT` at 3. |
| PATCH / DELETE | `/squad/me/sports/{sport}` | user | DELETE is blocked while the player is in a squad of that sport. |
| GET | `/squad/me/overview` | user | My squads, invitations, requests to review, my outgoing requests, limits, friend requests. |
| POST / DELETE | `/friends/{id}/request` | user | Sends a request, never adds instantly. A mutual request makes friends. Rate-limited. |
| POST | `/friends/{id}/accept` · `/reject` | user | |
| GET | `/friends` | user | My Squads → Players: `{ incoming, sent, friends }`, each a `FriendCard` (a `PlayerCard` with all the player's sports, `lastActiveAt` and the squads they play for that the viewer may see). `incoming` and `sent` newest first; `friends` most recently active first. `DELETE /friends/{id}/request` also disconnects an accepted connection, on both sides. |
| DELETE | `/friends/{id}` | user | Ends a connection, both sides. The other player is not told. |
| GET | `/follows` | user | `{followers, following}`, newest first. Each follower carries `iFollow`. |
| PUT / DELETE | `/follows/{id}` | user | Idempotent. `FORBIDDEN` for a private profile and across the under-18 line. 100 new follows a day. |
| GET | `/blocks` | user | `[{id, name}]`, players the caller blocked. |
| PUT / DELETE | `/blocks/{id}` | user | Blocking ends the connection, follows and pending invitations, both ways. Until undone, each gets `NOT_FOUND` for the other and cannot message, follow or invite. Unblocking restores nothing. |
| POST | `/squad/players/{id}/report` | user | `{reason, note?}`; `reason` is `harassment`, `fake`, `cheating`, `photo` or `other`. Goes to the Mera Maidaan team; the player is never told. 10 a day. |
| GET | `/squad/me/results` | user | Every result the caller played in (`MyResult`), any status, newest first. The single source for all My Account numbers; only `verified` ones count. |
| GET | `/squad/me/rankings` | user | Per sport, in the caller's city and district. `rank` is null below 3 verified matches (`matchesNeeded` says how many are left). `change` compares with 7 days ago. |
| GET | `/squad/me/public-profile` | user | What someone who is not connected sees; null for a private profile. |
| GET | `/squads?sport&state&district&city&category&visibility&lookingForPlayers&minSlots&q&page&pageSize` | anyone | Active, non-empty squads. Private squads are listed but join by invitation only. |
| POST | `/squads` | user | Creator joins as admin. Checks the 5-squad limit, the sport limit and a unique name per sport and city. Creates the group chat. |
| GET | `/squads/{id}` | anyone | `memberList` is null for non-members of a private squad. |
| PATCH | `/squads/{id}` | admin, captain | `maxMembers` can't go below the member count. Private squads always require approval. The sport can't change. |
| POST | `/squads/{id}/archive` | admin | Removes members, revokes links, cancels invites and requests, archives the chat. |
| POST | `/squads/{id}/message` | user | Member: opens the group chat. Non-member of a public squad: DM with the captain. Non-member of a private squad: `MESSAGING_FORBIDDEN`. |
| POST | `/squads/{id}/invitations` | admin, captain, vice captain | `{userId, position?, message?}`. One pending invitation per player. Not allowed for full squads or players who are `not_available`. |
| GET | `/squads/{id}/invitations` | squad staff | |
| POST | `/squad-invitations/{id}/accept` · `/reject` | invitee | An expired invitation returns `INVITE_EXPIRED` (410). Accept re-checks every limit. |
| POST | `/squad-invitations/{id}/cancel` | squad staff | |
| POST | `/squads/{id}/join-requests` | user | Public squads only. Idempotent. Joins straight away when `requiresApproval=false`. |
| GET | `/squads/{id}/join-requests` | admin, captain | |
| POST | `/squad-join-requests/{id}/approve` · `/reject` | admin, captain | Approve re-checks everything. On failure the request stays pending. |
| POST | `/squad-join-requests/{id}/cancel` | requester | |
| POST | `/squads/{id}/leave` | member | The admin must transfer first (`ADMIN_MUST_TRANSFER`), unless they are the last member, which archives the squad. Chat access is revoked. |
| DELETE | `/squads/{id}/members/{userId}` | admin, captain | Can't remove the admin. Chat access is revoked. |
| PATCH | `/squads/{id}/members/{userId}` | admin (role), staff or self (position) | `{role}` or `{position}`. One captain per squad. |
| POST | `/squads/{id}/transfer-admin` | admin | `{userId}`. The old admin becomes a player. |
| POST | `/squads/{id}/invite-links` | admin, captain | `{expiresInDays?, maxUses?, requiresApproval?}`. Revokes the previous link. Approval is forced for private squads. |
| GET | `/squads/{id}/invite-links` · `/active` | squad staff | Includes usage: opens, joins, requests, rejected. |
| POST | `/squad-invite-links/{id}/revoke` | admin, captain | |
| GET | `/squad-invite/{token}` | anyone | Public-safe preview. Records an open. Invalid links say why: not_found, expired, revoked, used_up or archived. |
| POST | `/squad-invite/{token}/redeem` | user | Re-checks the link, capacity, the 5-squad limit, sports, duplicates and privacy. Returns joined, requested, already_member or already_requested. Records usage. |
| POST | `/squad/results` (internal) | service | `MatchResultInput`, idempotent by `externalId`. Feeds stats from verified results. |

Guests who open a link see the preview. Joining sends them through sign-up or login, and they come back to the same `/squad/join/{token}` page to redeem.

## Players under 18

The client sends `minor: true`, never the date of birth (the backend should work it out from the verified one). A minor's profile starts with `profile=members`, `messages=friends` and `showStats=false`. Others get the first name only, with no photo. Adults and guests who are not connected to them also get no city or district, do not find them in player lists, and cannot message, follow, invite or send a request. Under-18 players cannot set messages to `everyone`.

## Badges and sport tiers

- **`UserLite.avatar`** is `{ photoUrl, iconId, nameColor }`, on every person the API returns (players, members, requests, invitations, captains). The app shows the photo first, then the icon, then the initials on `nameColor`. Initials are white, or navy on Lime.
- **Name colours:** Navy `#0B1633`, Royal blue `#2350B8`, Teal `#0F766E`, Red `#C8323B`, Purple `#6B3FA0`, Amber `#B45309`, Pink `#BE185D`, Lime `#D7FF00`. A new user gets one picked from their id (stable, never Lime).
- **Squads** use the same 8 for `color` on `POST /squads` and `PATCH /squads/{id}`. Without a value, the colour is picked from the squad id. A logo still shows first.
- **`PlayerSportStats.recent_matches_90d`** (`recentMatches90d`) counts verified matches in the last 90 days, and **`last_match_at`** (`lastMatchAt`) is the latest one. Both come from the `squad_player_stats` view, computed on read and never stored. The app ranks a player's sports by them to give gold, silver and bronze (ties go to more wins, then the most recent match). A sport with no recent matches shows grey.
- **`PlayerCard.sports`** lists all of the player's sports (max 3), including the row's sport. **`SquadMember.sports`** does the same for members. Stats in both follow the player's privacy setting.

## Error codes

| Code | HTTP | Meaning |
|---|---|---|
| UNAUTHORIZED | 401 | Not signed in |
| FORBIDDEN | 403 | Role doesn't allow it |
| NOT_FOUND | 404 | Missing or private |
| VALIDATION | 422 | Bad input (`fields`) |
| SQUAD_LIMIT | 409 | Already in 5 squads (create, join, accept, approve, redeem) |
| SPORT_LIMIT | 409 | Already plays 3 sports |
| SQUAD_FULL | 409 | No free slot |
| DUPLICATE_MEMBER | 409 | Already a member |
| ALREADY_INVITED | 409 | A pending invitation exists |
| INVITE_EXPIRED | 410 | Invitation expired |
| INVITE_NOT_PENDING | 409 | Already answered or cancelled |
| LINK_INVALID | 410 | Link expired, revoked, used up or unknown |
| PRIVATE_SQUAD | 403 | Private squads join by invitation |
| RECRUITMENT_CLOSED | 409 | The admin closed recruitment |
| ADMIN_MUST_TRANSFER | 409 | The admin must hand over before leaving |
| PLAYER_UNAVAILABLE | 409 | The player set "Not available" |
| MESSAGING_FORBIDDEN | 403 | Not allowed to message |
| NAME_TAKEN | 409 | Name already used in this sport and city |
| SQUAD_ARCHIVED | 410 | The squad is archived |
| CONFLICT | 409 | Concurrent change; retry |
| RATE_LIMITED | 429 | Too many requests |
