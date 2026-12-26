# Questions

Six places where two parts of the product, or the code and its documentation, do not say the same. The first five were
found by reading, and the last one by a run. Each one can still turn out to be meant this way.

## 1. Entry and exit pages are counted in two ways

- **What happens:** with PostgreSQL, each visit has its own entry page. A visitor who came twice and began on two different pages counts for both. With ClickHouse and no filter on the event, such as page, source or host name, the hourly table is grouped by session, so the same visitor counts only for the first entry page of the whole period. With such a filter, ClickHouse reads the raw events and also works by visit.
- **Where:** [`src/queries/sql/pageviews/getPageviewMetrics.ts:62`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/pageviews/getPageviewMetrics.ts#L62), [`src/queries/sql/pageviews/getPageviewMetrics.ts:196`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/pageviews/getPageviewMetrics.ts#L196), [`src/queries/sql/pageviews/getPageviewMetrics.ts:151`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/pageviews/getPageviewMetrics.ts#L151)
- **Seen by:** reading. Nobody ran it.
- **Question:** should the entry page belong to the visit in all three cases?
- **Answer:**

## 2. With ClickHouse, a day that begins at a half hour is cut at the full hour

- **What happens:** the hourly table keeps one time for each full hour in UTC. A day in India begins at 18:30 UTC. The row of 18:00 UTC is before that, so the first half hour of the day is not in the day, and it is in the day before. With PostgreSQL, or with a filter on page, source or host name, the exact time of each event is used. A comment beside the period before says that whole hours make both cover the same window. This is right for zones with full hours.
- **Where:** [`db/clickhouse/schema.sql:242`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L242), [`src/queries/sql/getWebsiteStats.ts:138`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L138), [`src/lib/date.ts:386-387`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/date.ts#L386-L387)
- **Seen by:** reading. Nobody ran it.
- **Question:** is this small difference accepted for zones such as India, Nepal and parts of Australia?
- **Answer:**

## 3. A new visit after 30 minutes depends on the clock hour

- **What happens:** a comment speaks of a 30-minute expiry, and a test speaks of 30 minutes of inactivity. In the code the 30 minutes are counted from the time in the token. That time is not renewed by later events, so a visitor who stays active also gets a new check after 30 minutes. The new visit code is then computed from the session and the clock hour. When the visit began in the same clock hour, it is the same code again, and no new visit begins.
- **Where:** [`src/lib/collection-session.ts:110-118`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L110-L118), [`src/app/api/send/route.ts:321`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L321), [`src/app/api/send/route.test.ts:678`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.test.ts#L678)
- **Seen by:** reading. Nobody ran it.
- **Question:** which of the two is the rule: 30 minutes without activity, or the clock hour?
- **Answer:**

## 4. The same page can have two paths in two reports

- **What happens:** a page view keeps the part after `#` in its path, and it follows the setting `REMOVE_TRAILING_SLASH`. A performance event of the same page does neither. So `/docs/#start` is `/docs/#start` in the page report and `/docs/` in the performance report.
- **Where:** [`src/app/api/send/route.ts:147`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L147), [`src/app/api/send/route.ts:170-173`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L170-L173), [`src/app/api/send/route.ts:294`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L294)
- **Seen by:** reading. Nobody ran it.
- **Question:** should both use the same path?
- **Answer:**

## 5. Two different lowest versions of PostgreSQL

- **What happens:** the README asks for version 12.14 or newer. The check at the start accepts version 9.4 and newer.
- **Where:** [`README.md:31`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/README.md#L31), [`scripts/check-db.js:8`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/scripts/check-db.js#L8)
- **Seen by:** reading. Nobody ran it.
- **Question:** should the check ask for the version in the README?
- **Answer:**

## 6. After a reset, an open page sends events for a visitor who is gone

- **What happens:** the page keeps a token with the code of its session. A request with a token does not look for the website or the session again. When a member resets the website, or deletes this visitor, the next event of the open page is stored, and its session is not. The overview then counts this visitor, and the list of visitors does not have them. The next full page load makes the session again. When the website is deleted, the event is stored for a website that does not exist, and no later deletion removes it.
- **Where:** [`src/app/api/send/route.ts:78`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L78), [`src/app/api/send/route.ts:125`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L125), [`src/queries/sql/sessions/getWebsiteSessions.ts:60`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/getWebsiteSessions.ts#L60)
- **Seen by:** a run, with PostgreSQL.
- **Question:** should a request with a token check that the session is still there?
- **Answer:**
