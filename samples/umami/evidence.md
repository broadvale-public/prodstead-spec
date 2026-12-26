# Evidence

164 files with routes under `src/app` hold 217 ways in. 24 of them are behind the 30 flows of `product.package`.

## Ways in

- The tracker and every other sender use one address for page views, events and identity | [`src/app/api/send/route.ts:23`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L23) | `export async function POST(request: Request) {`
- Many events in one request, at most 500, each given to the same code as a single one | [`src/app/api/batch/route.ts:36`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/batch/route.ts#L36) | `const response = await send.POST(newRequest);`
- Websites are listed and created here | [`src/app/api/websites/route.ts:31`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/route.ts#L31) | `export async function POST(request: Request) {`
- One website is deleted here | [`src/app/api/websites/[websiteId]/route.ts:109`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/route.ts#L109) | `export async function DELETE(`
- A website is reset here | [`src/app/api/websites/[websiteId]/reset/route.ts:22`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/reset/route.ts#L22) | `await resetWebsite(websiteId);`
- A website moves to a team or to a person here | [`src/app/api/websites/[websiteId]/transfer/route.ts:41`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/transfer/route.ts#L41) | `const website = await transferWebsite(websiteId, {`
- Goals are saved here | [`src/app/api/websites/[websiteId]/goals/route.ts:30`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/goals/route.ts#L30) | `await createReport({`
- Funnels are saved here in the same way | [`src/app/api/websites/[websiteId]/funnels/route.ts:30`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/funnels/route.ts#L30) | `await createReport({`
- A person joins a team here | [`src/app/api/teams/join/route.ts:37`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/join/route.ts#L37) | `const user = await createTeamUser(auth.user.id, team.id, ROLES.teamMember);`
- A team is created here | [`src/app/api/teams/route.ts:69`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/route.ts#L69) | `const team = await createTeam(`
- A share of a website is created here | [`src/app/api/websites/[websiteId]/shares/route.ts:67`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/shares/route.ts#L67) | `const share = await createShare({`
- A website for a team is made at the same address as an own one | [`src/app/api/websites/route.ts:56`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/route.ts#L56) | `? await canCreateTeamWebsite(auth, teamId)`
- The name and the domain of a website are changed here | [`src/app/api/websites/[websiteId]/route.ts:72`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/route.ts#L72) | `const website = await updateWebsite(websiteId, {`
- One visitor is deleted here, only without ClickHouse | [`src/app/api/websites/[websiteId]/sessions/[sessionId]/route.ts:80`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/sessions/%5BsessionId%5D/route.ts#L80) | `const deletedSession = await deleteSession(websiteId, sessionId);`
- The shares of a website are listed here | [`src/app/api/websites/[websiteId]/shares/route.ts:29`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/shares/route.ts#L29) | `if (!(await canViewAuthenticatedWebsite(auth, websiteId))) {`
- The saved goals are listed here, and the funnels in the same way | [`src/app/api/websites/[websiteId]/goals/route.ts:17`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/goals/route.ts#L17) | `await getReports({ where: { websiteId, type: 'goal', website: { deletedAt: null } } }, query),`
- One team and its members are read here | [`src/app/api/teams/[teamId]/route.ts:20`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/%5BteamId%5D/route.ts#L20) | `const team = await getTeam(teamId, { includeMembers: true });`
- A share is changed here | [`src/app/api/share/id/[shareId]/route.ts:57`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/share/id/%5BshareId%5D/route.ts#L57) | `const result = await updateShare(shareId, {`
- A share is deleted here | [`src/app/api/share/id/[shareId]/route.ts:95`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/share/id/%5BshareId%5D/route.ts#L95) | `await deleteShare(shareId);`
- A shared page is opened here | [`src/app/api/share/[slug]/route.ts:122`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/share/%5Bslug%5D/route.ts#L122) | `const share = await getShareByCode(slug);`
- Not found: a job that starts by the clock in the server code. Looked for `cron` and `setInterval` under `src/`, and in `vercel.json`

## Things

- A website has an owner or a team, both optional in the table | [`prisma/schema.prisma:103`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L103) | `userId    String?   @map("user_id") @db.Uuid`
- A website keeps the time of its last reset | [`prisma/schema.prisma:102`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L102) | `resetAt   DateTime? @map("reset_at") @db.Timestamptz(6)`
- The access code of a team is unique | [`prisma/schema.prisma:235`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L235) | `accessCode        String?   @unique @map("access_code") @db.VarChar(50)`
- A team member has a role | [`prisma/schema.prisma:256`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L256) | `role      String    @db.VarChar(50)`
- A session row holds browser, system, device, screen, language and place | [`prisma/schema.prisma:58`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L58) | `browser    String?   @db.VarChar(20)`
- An event row holds the visit code. There is no table for visits | [`prisma/schema.prisma:137`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L137) | `visitId        String    @map("visit_id") @db.Uuid`
- A session has one value for each property key | [`prisma/schema.prisma:223`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L223) | `@@unique([sessionId, dataKey])`
- One link between a website, a visitor id and a session | [`prisma/schema.prisma:93`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L93) | `@@id([websiteId, distinctId, sessionId])`
- Goals and funnels are rows of the table for reports | [`prisma/schema.prisma:272`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L272) | `type        String    @db.VarChar(50)`
- The address of a share is unique | [`prisma/schema.prisma:406`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L406) | `slug       String    @unique() @db.VarChar(100)`
- With ClickHouse, browser and the other visitor facts stand on each event | [`db/clickhouse/schema.sql:10`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L10) | `browser LowCardinality(String),`

## Actors and access

- The four team roles and their order | [`src/lib/constants.ts:194`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L194) | `[ROLES.teamViewOnly]: 0,`
- What a team member may do | [`src/lib/constants.ts:237`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L237) | `[ROLES.teamMember]: [`
- An administrator may see every website | [`src/permissions/website.ts:15`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L15) | `if (user?.isAdmin) {`
- A person sees an own website | [`src/permissions/website.ts:37`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L37) | `return user.id === entity.userId && (await hasWebsiteBillingAccess(entity));`
- A team member of any role sees the websites of the team | [`src/permissions/website.ts:43`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L43) | `return !!teamUser && (await hasWebsiteBillingAccess(entity));`
- A team member changes a website when the role has that permission | [`src/permissions/website.ts:181`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L181) | `hasPermission(teamUser.role, PERMISSIONS.websiteUpdate)`
- The view-only role of an account is stronger than a team role | [`src/permissions/website.ts:160`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L160) | `// A team role or ownership never overrides a globally view-only user.`
- Only a manager or the owner of the team moves an own website into it | [`src/permissions/website.ts:285`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L285) | `hasPermission(teamUser.role, PERMISSIONS.websiteTransferToTeam)`
- Only the owner of the team takes a website out of it | [`src/permissions/website.ts:251`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L251) | `hasPermission(teamUser.role, PERMISSIONS.websiteTransferToUser)`
- The access code is taken out of the reply for a role that cannot change the team | [`src/app/api/teams/[teamId]/route.ts:29`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/%5BteamId%5D/route.ts#L29) | `const { accessCode: _accessCode, ...rest } = team;`
- The single events of a shared page need the section for events | [`src/app/api/websites/[websiteId]/events/route.ts:25`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/events/route.ts#L25) | `if (!(await canViewWebsiteSectionRows(auth, websiteId, 'events'))) {`
- A shared page shows only the sections of the share | [`src/permissions/share.ts:81`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/share.ts#L81) | `shareToken.parameters?.[key] === true &&`
- The share is read again on each request, so a deleted share stops at once | [`src/lib/auth.ts:305`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/auth.ts#L305) | `const share = await getShare(token.shareId);`

## Flows

- add-website: a website without a team belongs to its maker | [`src/app/api/websites/route.ts:77`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/route.ts#L77) | `data.userId = auth.user.id;`
- add-website, change-website: the domain must be there when a website is made | [`src/app/api/websites/request-schema.ts:31`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/request-schema.ts#L31) | `domain: z.string().trim().regex(DOMAIN_REGEX).max(500),`
- start-team: the maker becomes the owner, in the same transaction | [`src/queries/prisma/team.ts:160`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/team.ts#L160) | `role: ROLES.teamOwner,`
- start-team: the code is `team_` and 16 random characters | [`src/app/api/teams/route.ts:73`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/route.ts#L73) | `accessCode:`
- join-team: the new member gets the role team-member | [`src/app/api/teams/join/route.ts:37`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/join/route.ts#L37) | `const user = await createTeamUser(auth.user.id, team.id, ROLES.teamMember);`
- move-website-to-team: the owner is emptied and the team is set | [`src/app/api/websites/[websiteId]/transfer/route.ts:42`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/transfer/route.ts#L42) | `userId: null,`
- record: a page that already has a token skips the search for the website | [`src/app/api/send/route.ts:78`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L78) | `if (!cache?.websiteId) {`
- record: a robot gets a normal answer and nothing is stored | [`src/app/api/send/route.ts:98`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L98) | `return json({ beep: 'boop' });`
- record: the session code comes from website, address, browser text, salt and visitor id | [`src/lib/collection-session.ts:111`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L111) | `const sessionId = uuid(sourceId, ip, userAgent, sessionSalt, distinctId ?? '');`
- record: the standard salt changes each month | [`src/lib/crypto.ts:92`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/crypto.ts#L92) | `return hash(startOfMonth(createdAt).toUTCString());`
- record: the visit code comes from the session and the clock hour | [`src/lib/collection-session.ts:110`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L110) | `const visitSalt = hash(startOfHour(createdAt).toUTCString());`
- record: a token older than 30 minutes gets a new visit code | [`src/lib/collection-session.ts:115`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L115) | `if (sessionDrift`
- record: an existing session row stays as it is | [`src/queries/sql/sessions/createSession.ts:53`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/createSession.ts#L53) | `on conflict (session_id) do nothing`
- record: a name makes it a custom event, no name a page view | [`src/app/api/send/route.ts:203`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L203) | `: name`
- record: the event is one write, its properties are the next | [`src/queries/sql/events/saveEvent.ts:141`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L141) | `await prisma.client.websiteEvent.create({ data: row });`
- record: the answer holds the token for the next event | [`src/app/api/send/route.ts:325`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L325) | `return json({ cache: token, sessionId, visitId });`
- identify-visitor: only an empty visitor id is filled | [`src/queries/sql/sessions/updateSession.ts:31`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/updateSession.ts#L31) | `and coalesce(distinct_id, '') = ''`
- identify-new-visitor, record-event-with-an-id: a request with an id asks for the session that has no other id yet | [`src/app/api/send/route.ts:119`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L119) | `claimSession: tryClaimAnonymousSession,`
- record-event-with-an-id: the event makes the link, and does not fill the visitor id of the session | [`src/queries/sql/sessions/tryClaimAnonymousSession.ts:82`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/tryClaimAnonymousSession.ts#L82) | `insert into session_link (website_id, session_id, distinct_id, created_at)`
- identify-again, describe-visitor: a property that is there gets the new value | [`src/queries/sql/sessions/saveSessionData.ts:94`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/saveSessionData.ts#L94) | `string_value = excluded.string_value,`
- see-visitor: the shown id comes from the links, when there is exactly one | [`src/app/api/websites/[websiteId]/sessions/[sessionId]/route.ts:41`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/sessions/%5BsessionId%5D/route.ts#L41) | `data.distinctId = distinctId;`
- identify-visitor: on PostgreSQL a lock lets one identity claim a session | [`src/queries/sql/sessions/tryClaimAnonymousSession.ts:40`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/tryClaimAnonymousSession.ts#L40) | `select pg_advisory_xact_lock(('x'`
- see-overview: visitors are different sessions | [`src/queries/sql/getWebsiteStats.ts:43`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L43) | `count(distinct t.session_id) as "visitors",`
- see-overview: a bounce is one page view and no custom event | [`src/queries/sql/getWebsiteStats.ts:45`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L45) | `${excludeBounce ? '0' : 'coalesce(sum(case when t.c = 1 and t.has_custom_event = 0 then 1 else`
- see-overview: the server asks again for the period before | [`src/app/api/websites/[websiteId]/stats/route.ts:35`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/stats/route.ts#L35) | `const comparison = await getWebsiteStats(websiteId, {`
- reset-website: PostgreSQL rows are deleted and the time is set | [`src/queries/prisma/website.ts:274`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L274) | `resetAt: new Date(),`
- reset-website: every report begins after the reset | [`src/lib/request.ts:140`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/request.ts#L140) | `data.startDate = maxDate(data.startDate, new Date(website?.resetAt));`
- delete-website: reports, segments, notes and shares go in the same transaction | [`src/queries/prisma/website.ts:300`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L300) | `await tx.report.deleteMany({`
- share-website: the address is 16 random characters | [`src/app/api/websites/[websiteId]/shares/route.ts:65`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/shares/route.ts#L65) | `const slug = getRandomChars(16);`
- change-share: an address that is taken is refused | [`src/app/api/share/id/[shareId]/route.ts:66`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/share/id/%5BshareId%5D/route.ts#L66) | `return badRequest({ message: 'That slug is already taken.' });`
- open-shared-page: the answer holds a token that names the share | [`src/app/api/share/[slug]/route.ts:167`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/share/%5Bslug%5D/route.ts#L167) | `data.token = createToken({ ...data, type: SHARE_TOKEN_TYPE }, secret());`

## Outside

- PostgreSQL is always there, also with ClickHouse | [`scripts/check-db.js:34`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/scripts/check-db.js#L34) | `if (!process.env.DATABASE_URL) {`
- ClickHouse is used when its address is set | [`src/lib/db.ts:27`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/db.ts#L27) | `if (process.env.CLICKHOUSE_URL) {`
- Kafka stands between the server and ClickHouse when it is set | [`src/queries/sql/events/saveEvent.ts:269`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L269) | `if (kafka.enabled) {`
- Redis is optional and keeps websites for one day | [`src/lib/load.ts:10`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/load.ts#L10) | `website = await redis.client.fetch(`
- The place of a visitor comes from headers of the hosting service or from a local file | [`src/lib/detect.ts:118`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/detect.ts#L118) | `process.env.GEOLITE_DB_PATH`
- Icons of websites come from DuckDuckGo | [`src/lib/constants.ts:25`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L25) | `export const FAVICON_URL = 'https://icons.duckduckgo.com/ip3/{{domain}}.ico';`

## Secrets and settings

- `APP_SECRET` is part of every session code | [`src/lib/crypto.ts:63`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/crypto.ts#L63) | `return v5(hash(...args, secret()), v5.DNS);`
- `SALT_ROTATION` changes how often a visitor gets a new session | [`src/lib/collection-session.ts:106`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L106) | `const baseSalt = getSalt(process.env.SALT_ROTATION, createdAt);`
- `REMOVE_TRAILING_SLASH` changes the path of page views | [`src/app/api/send/route.ts:170`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L170) | `if (process.env.REMOVE_TRAILING_SLASH) {`
- `COLLECT_API_ENDPOINT` changes the address in the tracker at the start of the container | [`scripts/update-tracker.js:6`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/scripts/update-tracker.js#L6) | `const endPoint = process.env.COLLECT_API_ENDPOINT;`

## Nearly exact

- session: with ClickHouse there is no session row, it is read from the events | [`src/app/api/send/route.ts:122`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L122) | `const shouldEnsureSession = !clickhouse.enabled && sessionDrift;`
- reset-website: this code removes nothing from ClickHouse | [`src/queries/prisma/website.ts:269`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L269) | `await deleteWebsiteDependentData(tx, websiteId);`
- delete-website: in the cloud service the website row stays, with a time of deletion | [`src/queries/prisma/website.ts:316`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L316) | `const website = cloudMode`
- record: the kind of an event follows from its name. The flow does not say so | [`src/app/api/send/route.ts:205`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L205) | `: EVENT_TYPE.pageView;`
- identify-new-visitor: identify can also come first without an id. Then there is a session and no link. No flow says it | [`src/app/api/send/route.ts:282`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L282) | `if (data) {`
- add-website: spaces around the name and the domain are cut off, and `ensures` says "as asked" | [`src/app/api/websites/request-schema.ts:30`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/request-schema.ts#L30) | `name: z.string().trim().min(1).max(100),`
- record: the path is stored without the part after `?`, and `%20` becomes a space | [`src/app/api/send/route.ts:217`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L217) | `urlPath: safeDecodeURI(urlPath),`
- record: a path is cut at 500 characters, and the name of an event at 50 | [`src/queries/sql/events/saveEvent.ts:131`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L131) | `eventName: truncateString(eventName, FIELD_LENGTH.eventName) ?? null,`
- see-visitor: a visitor without an event is not found | [`src/queries/sql/sessions/getWebsiteSession.ts:65`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/getWebsiteSession.ts#L65) | `join website_event on website_event.session_id = session.session_id`
- record-next-event: a page with an old token can store an event for a session or a website that is gone. See question 6 | [`src/app/api/send/route.ts:125`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L125) | `if ((!clickhouse.enabled && !cache?.sessionId) || shouldEnsureSession) {`
- identify-visitor: a visitor id that is there is kept | [`src/queries/sql/sessions/updateSession.ts:31`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/updateSession.ts#L31) | `and coalesce(distinct_id, '') = ''`
- share: the package has 2 of the 14 sections | [`src/permissions/share.ts:5`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/share.ts#L5) | `export type ShareSection =`
- open-shared-page: a share without any section shows all of them | [`src/permissions/share.ts:70`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/share.ts#L70) | `if (!hasSectionParameters) {`
- member: an administrator and the view-only account are only in comments | [`src/lib/constants.ts:213`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L213) | `[ROLES.admin]: [PERMISSIONS.all],`

## Compared with the running product

A program made 7,500 random requests to the API of Umami with PostgreSQL, as three members, as pages that are measured and as
guests, in a closed network. After each one it compared the change of the data, or the answer, with the package.

At first it found many differences. All but one were faults of the package, and it is corrected in five places. First,
flows were missing: a website can be made for a team, changed, and taken out of a team, a visitor can be shown and deleted,
the first contact can be an identify, an identify can come again, an event can carry a visitor id, and members read their teams,
shares and saved reports. Second, a team member who may only look also sees the shares, and the package said no. Third, the
domain of a new website is needed, and the package said optional. Fourth, the overview is computed from the events only, and
the package said that it gives each session. Fifth, a shared page with only the overview gives numbers, and not the single events.

Now it finds nothing that the package does not allow, when no page sends an old token. With old tokens there is one difference,
and it is a question for the product: number 6. It found no fault in five of the six statements. The sixth, `no-cookie`, needs a browser.

Not compared: ClickHouse, Redis and Kafka, the tracker script and the screens, administrators, accounts that may only look, two requests at the same moment,
the edges of a time range, and the numbers of the overview except in the statement `bounce`.

## Left out

The number is the number of ways in.

- Two-factor sign-in 6, sign-in 5, own profile 7, accounts 6, administration 8: needed to run it, not what makes it Umami
- Boards 8, dashboard 2, links 8, pixels 8, and the two short addresses for links and pixels 2
- Session recording and replays 7, heatmaps 1, errors of the website 8, notes on the chart 5, saved segments and cohorts 5
- Tables of event data and session data 22, export 1
- The old report addresses that are kept for older clients 16, the server for AI assistants 4 with its OPTIONS
- Reports that are described in the documents but have no flow: goals, funnels, journeys, retention, UTM, attribution, revenue, performance, realtime, events and sessions
- Adding, changing and removing a member of a team: described in `docs/user-flows.md`, no flow
- Changing or deleting a team: described in `docs/user-flows.md`, no flow
- An older way to share: the address of a website takes `shareId`. A text makes a share with this address, and `null` deletes all shares of the website
- The billing limits of the cloud service, the packages under `packages/`, and the screens except those of the flows