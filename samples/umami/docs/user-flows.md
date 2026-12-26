# Umami: user flows

Umami counts the visits of a website and shows them in simple reports, without a cookie.
The owner adds a website, puts one line of script into its pages, and reads the numbers.
A team can own websites together, and a report can be shared with somebody who has no account.
**This document covers** the tracker, collecting, websites and teams, the main reports and sharing. It does not cover
boards, links, pixels, session replay, heatmaps, error tracking, sign-in and administration.

## 1. The product in short

People who run a website use it to see how many visitors came, from where, and what they looked at. They meet it as a
website that they run themselves or use as a service. The pages that are measured meet it as a small script.

Places: [`README.md:8`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/README.md#L8), [`src/app/(main)/websites/[websiteId]/settings/WebsiteTrackingCode.tsx:33`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/%28main%29/websites/%5BwebsiteId%5D/settings/WebsiteTrackingCode.tsx#L33)

## 2. The actors

| Actor | Who it is | Comes to |
| --- | --- | --- |
| `member` | Somebody with an account | Add websites, read reports, work in a team, share |
| `guest` | Somebody with the address of a shared page | Read the sections that were shared |
| `tracked-page` | The tracker script in a page, or a program that sends the same request | Send page views, events and identity |

A member has one role in each team. No clock starts anything in the server code.

| Role in a team | Reads reports | Adds, changes, deletes websites | Changes team and members | Moves own website in | Moves team website out | Deletes team |
| --- | --- | --- | --- | --- | --- | --- |
| Owner | yes | yes | yes | yes | yes | yes |
| Manager | yes | yes | yes | yes | no | no |
| Member | yes | yes | no | no | no | no |
| View only | yes | no | no | no | no | no |

An administrator of the installation may do all of this everywhere. An account that is itself "view-only" changes
nothing, also when its team role is higher.

Places: [`src/lib/constants.ts:212-243`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L212-L243), [`src/permissions/website.ts:15`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L15), [`src/permissions/website.ts:160`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L160)

## 3. All flows

| Flow | Who | Where it starts | What is different after it |
| --- | --- | --- | --- |
| `add-website` | member | Websites, "Add website" | There is a website, and its tracking code can be copied |
| `add-website-for-a-team` | member | Websites of the team | The team has a new website |
| `change-website` | member | Settings of the website | It has another name or domain |
| `start-team` | member | Teams | There is a team. The maker is its owner |
| `join-team` | member | Teams, with an access code | The person is a member of the team |
| `see-team`, `see-access-code` | member | Teams | Nothing. Only an owner or a manager sees the code |
| `move-website-to-team` | member | Settings of the website | The team has the website |
| `take-website-out-of-team` | member | Settings of the website | The owner of the team has the website |
| `record-first-event` | tracked-page | A page opens | A new visitor and an event are counted |
| `record-next-event` | tracked-page | A next page or an event | One more event for the same visitor |
| `record-event-with-an-id` | tracked-page | An event that carries a visitor id | One more event, and the session is linked to the id |
| `identify-visitor` | tracked-page | The website calls `identify` | The visitor has an id and properties |
| `identify-new-visitor` | tracked-page | The same, as the first contact or with another id | There is a new visitor with this id |
| `identify-again`, `describe-visitor` | tracked-page | The same, with the id that is there or with none | The properties are new or changed |
| `see-overview` | member | Click on a website | Nothing. The numbers are shown |
| `see-events`, `see-visitor` | member | Events, Sessions | Nothing. The events or one visitor are shown |
| `delete-visitor` | member | The page of one visitor | The visitor and the events are gone. Not with ClickHouse |
| `save-report` | member | Goals or Funnels | The definition is saved for all who see the website |
| `see-saved-reports`, `see-shares` | member | Goals, Funnels, Settings of the website | Nothing. The list is shown |
| `share-website` | member | Settings of the website | There is an address that shows some sections |
| `change-share` | member | The list of shares | Other sections are shown at the same address |
| `stop-sharing` | member | The list of shares | The address shows nothing |
| `open-shared-page` | guest | The shared address | Nothing. The overview is shown |
| `open-shared-events` | guest | The same address, when the events are shared | Nothing. The events are shown |
| `reset-website` | member | Settings of the website | The website is there, and its numbers begin again |
| `delete-website` | member | Settings of the website | The website and its reports are gone |

Places: `.prodstead/product.package` has each flow in exact form.

## 4. The main flows

### Add a website and count the first visit

1. The member gives a name and a domain. Both are needed on the screen.
2. The settings of the website show one line of script. The member puts it into the pages.
3. Somebody opens a page. The script sends the address of the page, its title, the screen size, the language and the
   page before.
4. The server adds browser, system, device and place, and stores the event.

```mermaid
flowchart TD
  add["Give name and domain"] --> ok{"Is the domain valid?"}
  ok -->|"no"| fix["The form asks for a valid domain"]
  fix --> add
  ok -->|"yes"| copy["Copy the line of script into the pages"]
  copy --> visit["A visitor opens a page"]
  visit --> human{"Does the browser say it is a robot?"}
  human -->|"yes"| drop["Nothing is counted"]
  human -->|"no"| known{"Seen this month?"}
  known -->|"no"| new["New visitor and page view"]
  known -->|"yes"| more["One more page view"]
```

**What can stop it:** a domain that is not valid. A script with a wrong website id gets "Website not found." The visitor
never sees an error, because the script is silent. **After it:** a page that changes its address without a new load, as
many modern websites do, is counted too, 300 milliseconds after the change.

Places: [`src/app/(main)/websites/WebsiteAddForm.tsx:44-47`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/%28main%29/websites/WebsiteAddForm.tsx#L44-L47), [`src/tracker/index.ts:360-371`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L360-L371), [`src/tracker/index.ts:399`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L399), [`src/tracker/index.ts:529`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L529), [`src/app/api/send/route.ts:82`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L82), [`src/app/api/send/route.ts:98`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L98)

### Send an event and give a visitor a name

A click on an element with the attribute `data-umami-event` sends an event with that name. The website can also call
`umami.track("name", data)`. When the data has `revenue` and `currency`, the event also counts as revenue.
`umami.identify("id", data)` gives the visitor an id and properties. What the visitor did just before
that call stays with them, when it is the same browser and no other id has that session. With ClickHouse, this needs Redis.

Places: [`src/tracker/index.ts:328`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L328), [`src/tracker/index.ts:542-569`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L542-L569), [`src/queries/sql/events/saveEvent.ts:154-172`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L154-L172), [`src/lib/collection-session.ts:52-84`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L52-L84), [`src/queries/sql/sessions/tryClaimAnonymousSession.ts:107-112`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/tryClaimAnonymousSession.ts#L107-L112)

### Read the reports

The overview shows five numbers, each beside the number of the period before:

| Number | What it means here |
| --- | --- |
| Visitors | Different sessions. One browser at one address is one session for one month |
| Visits | A visitor in one clock hour, or in one longer stay on the same loaded page. See question 3 |
| Views | Page views |
| Bounce rate | Visits with one page view and no event of their own, as a part of all visits |
| Visit duration | Time between the first and the last event of a visit, on average |

| Report | What the member learns | Good to know |
| --- | --- | --- |
| Goals | How many visitors reached a page or an event | The definition is saved and can be opened again |
| Funnels | How many visitors did 2 to 8 steps in order | Each step must follow within a number of minutes |
| Journeys | The most usual ways through the website | 2 to 7 steps, the 100 most usual ways |
| Retention | Who comes back on which day | Up to day 31 |
| UTM | Which campaigns bring visitors | Reads the five `utm_` words of the address |
| Attribution | Which source gets the credit for a result | First click or last click |
| Realtime | What happened in the last 30 minutes | Asks again every 10 seconds |

```mermaid
flowchart TD
  choose["Choose website and dates"] --> may{"Own website, or one of a team?"}
  may -->|"no"| none["No numbers"]
  may -->|"yes"| look["Read the overview"]
  look --> ask{"Is a special question left?"}
  ask -->|"which visitors"| filter["Filter by page, source or country"]
  filter --> look
  ask -->|"do they reach a goal"| save["Save a goal or a funnel"]
  save --> again["Open it later with other dates"]
```

**What can stop it:** a member who does not have the website, and is not in its team, gets no numbers.
**After it:** a range that begins before the last reset begins at the reset.

Places: [`src/app/(main)/websites/[websiteId]/WebsiteMetricsBar.tsx:35-73`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/%28main%29/websites/%5BwebsiteId%5D/WebsiteMetricsBar.tsx#L35-L73), [`src/queries/sql/getWebsiteStats.ts:41-64`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L41-L64), [`src/lib/schema.ts:256`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/schema.ts#L256), [`src/lib/schema.ts:273-275`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/schema.ts#L273-L275), [`src/lib/schema.ts:283`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/schema.ts#L283), [`src/queries/sql/funnels/getFunnel.ts:419`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/funnels/getFunnel.ts#L419), [`src/queries/sql/journeys/getJourney.ts:131`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/journeys/getJourney.ts#L131), [`src/lib/analytics-schema.ts:102`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/analytics-schema.ts#L102), [`src/queries/sql/retention/getRetention.ts:97`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/retention/getRetention.ts#L97), [`src/queries/sql/attribution/getAttribution.ts:65`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/attribution/getAttribution.ts#L65), [`src/lib/constants.ts:42-43`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L42-L43), [`src/lib/request.ts:139-141`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/request.ts#L139-L141)

### Share a report

1. The member gives the share a name and chooses among 14 sections. Overview and Events are chosen already.
2. Umami makes an address with 16 random characters. The member sends it to somebody.
3. The guest opens it. No account is needed.
4. The member can change the sections later, or delete the share. Both work at the next request of the guest.

```mermaid
flowchart TD
  pick["Name the share and choose sections"] --> any{"Name given and a section chosen?"}
  any -->|"no"| wait["The save button stays off"]
  any -->|"yes"| link["Copy the address"]
  link --> open["The guest opens it"]
  open --> live{"Does the share still exist?"}
  live -->|"no"| gone["No report is shown"]
  live -->|"yes"| sec{"Is this section shared?"}
  sec -->|"no"| first["Back to the first page of the share"]
  sec -->|"yes"| see["The guest reads the report"]
```

**What can stop it:** an address that is already taken, "That slug is already taken." This can only happen to a program
that chooses its own address. The screen does not offer to change it.

Places: [`src/app/(main)/websites/[websiteId]/settings/ShareEditForm.tsx:111-116`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/%28main%29/websites/%5BwebsiteId%5D/settings/ShareEditForm.tsx#L111-L116), [`src/app/(main)/websites/[websiteId]/settings/ShareEditForm.tsx:173`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/%28main%29/websites/%5BwebsiteId%5D/settings/ShareEditForm.tsx#L173), [`src/app/api/websites/[websiteId]/shares/route.ts:65`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/shares/route.ts#L65), [`src/app/share/[slug]/[[...path]]/SharePage.tsx:101-105`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/share/%5Bslug%5D/%5B%5B...path%5D%5D/SharePage.tsx#L101-L105), [`src/lib/auth.ts:299-315`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/auth.ts#L299-L315), [`src/app/api/share/id/[shareId]/route.ts:66`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/share/id/%5BshareId%5D/route.ts#L66)

### Work in a team

1. A member starts a team and becomes its owner. Umami makes an access code. Owners and managers see it.
2. They send the code to others. Somebody who gives the code becomes a member of the team.
3. An owner or a manager can also add an account directly, with a role. They can change or remove members below their own
   role.
4. Members add websites for the team. An owner or a manager moves an own website into it.

```mermaid
flowchart TD
  start["Start a team"] --> code["Send the access code"]
  code --> give["Another person gives the code"]
  give --> right{"Is there a team with this code?"}
  right -->|"no"| none["Team not found."]
  right -->|"yes"| already{"In the team already?"}
  already -->|"yes"| twice["User is already a team member."]
  already -->|"no"| in["Now a member, sees all websites of the team"]
```

**After it:** when a website moves, a board that shows only this website moves with it. When a team is deleted, its
websites are deleted too.

Places: [`src/app/api/teams/route.ts:69-76`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/route.ts#L69-L76), [`src/app/api/teams/join/route.ts:27-37`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/join/route.ts#L27-L37), [`src/app/api/teams/[teamId]/route.ts:26-32`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/%5BteamId%5D/route.ts#L26-L32), [`src/app/api/teams/[teamId]/users/[userId]/route.ts:56-65`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/%5BteamId%5D/users/%5BuserId%5D/route.ts#L56-L65), [`src/queries/prisma/website.ts:225-250`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L225-L250), [`src/queries/prisma/team.ts:189-191`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/team.ts#L189-L191)

## 5. The life of things

A website has no field for its state. Its life is in who has it and in the time of its last reset.

```mermaid
stateDiagram-v2
  [*] --> OwnWebsite: add-website
  [*] --> TeamWebsite: add for a team
  OwnWebsite --> TeamWebsite: move-website-to-team
  TeamWebsite --> OwnWebsite: team owner takes it out
  OwnWebsite --> OwnWebsite: reset-website
  TeamWebsite --> TeamWebsite: reset-website
  OwnWebsite --> [*]: delete-website
  TeamWebsite --> [*]: delete-website
```

A visitor also has a life. It begins with the first event, and a new one begins with the next month. It can get an id
once. An event never changes after it is stored.

Places: [`prisma/schema.prisma:102-104`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L102-L104), [`src/app/api/websites/[websiteId]/transfer/route.ts:25-47`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/transfer/route.ts#L25-L47), [`src/lib/crypto.ts:92`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/crypto.ts#L92), [`src/queries/sql/sessions/updateSession.ts:31`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/updateSession.ts#L31)

## 6. What the product does not let you do

- **Follow one visitor over months.** The code for a visitor changes each month, unless a setting says otherwise.
  An id from `identify` connects the sessions.
- **Get the numbers back after a reset.** The screen asks the member to type RESET first, and DELETE before a deletion.
- **Give a website to another person.** A member can give it to a team, or take it out of a team for themselves.
- **Join a team twice, or with a chosen role.** The code always gives the role "member".
- **Make somebody the owner of a team through its member list.** The roles to choose are manager, member and view only.

Places: [`src/lib/crypto.ts:82-102`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/crypto.ts#L82-L102), [`src/app/(main)/websites/[websiteId]/settings/WebsiteResetForm.tsx:4`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/%28main%29/websites/%5BwebsiteId%5D/settings/WebsiteResetForm.tsx#L4), [`src/app/(main)/websites/[websiteId]/settings/WebsiteDeleteForm.tsx:4`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/%28main%29/websites/%5BwebsiteId%5D/settings/WebsiteDeleteForm.tsx#L4), [`src/permissions/website.ts:245`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L245), [`src/lib/schema.ts:165`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/schema.ts#L165)

Every section of the outline is here.
