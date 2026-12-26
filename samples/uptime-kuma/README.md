# Uptime Kuma

Uptime Kuma is a tool on your own server that checks your websites and services again and again, and tells you when one
goes down.

## In two minutes

- **The browser hears it before the database.** The result of a check goes to the open dashboards and to your channels first. The
  row is stored after that ([`server/model/monitor.js:1147-1152`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1147-L1152)).
- **"Pending" counts as down, maintenance counts as nothing.** A failed check with retries left makes your uptime a bit
  lower. A maintenance window does not change it ([`server/uptime-calculator.js:534-541`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L534-L541),
  [`server/uptime-calculator.js:238-241`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L238-L241)).
- **A group never checks anything.** It reads the last result of each child, and the worst one wins
  ([`server/monitor-types/group.js:26-52`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/monitor-types/group.js#L26-L52)).
- **A push that says "down" is believed at once.** It does not use the retries. A push that did not come does
  ([`server/routers/api-router.js:381-383`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L381-L383), [`server/model/monitor.js:818`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L818)).
- **At 03:14 each night, ordinary results older than a day are deleted.** The ones that marked a change stay, and the last
  100 of each monitor. The uptime for a year still works, because it is counted at each check ([`server/jobs.js:9`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/jobs.js#L9),
  [`server/database.js:1061`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/database.js#L1061)).
- **After a restart, the monitors start one by one,** 0.3 to 1 second apart, so that they do not all call out at the same
  moment ([`server/server.js:1653-1654`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1653-L1654)).

## The product in one picture

What happens each time a check is due:

```mermaid
flowchart TD
  due["It is time for a check"] --> window{"Is a maintenance window running?"}
  window -->|"yes"| quiet["Maintenance: nothing is checked"]
  window -->|"no"| answer{"Does the service answer well?"}
  answer -->|"yes"| up["Up"]
  answer -->|"no"| left{"Are retries left?"}
  left -->|"yes"| pending["Pending: try again soon"]
  left -->|"no"| down["Down"]
  up --> change{"Is this new?"}
  down --> change
  change -->|"yes"| message["The channels get a message"]
  change -->|"no"| rest["No message"]
```

## Read more

| File | For whom | Worth opening for |
| --- | --- | --- |
| [User flows](docs/user-flows.md) | Product owner, designer, new person | When you get a message, and when it stays quiet |
| [High-level design](docs/hld.md) | Architect, head of technology | What happens inside, in order, when a website goes down |
| [Low-level design](docs/lld.md) | The engineer who changes the code next week | The files to touch for a new monitor, provider or switch |
| [product.package](product.package) | Anyone who wants the product on one page | 19 flows in a small language that a program can check |
| [Questions](questions.md) | The people who make Uptime Kuma | Nine places where two parts do not say the same, or where the result may surprise |
| [Evidence](evidence.md) | Anyone who doubts a sentence | The file, the line and the words behind each fact |

## What it covers

**Read:** monitors and their checks, up, down, pending and retries, notifications, status pages, incidents and
maintenance windows. That is 23 of the 123 ways into the server, and the ones without which the product has no use.

**Not read, or only in part:** sign-in and setup, settings, tags, proxies, Docker hosts, remote browsers, API keys, the API
for programs, badges, the Cloudflare tunnel, and the details of each monitor type and each provider.

The documents come from reading the code. The package was also compared with a running Uptime Kuma, and corrected in three
places after that. [evidence.md](evidence.md) says what was compared.

## About this sample

- **How it was made:** an AI agent used the two skills of [prodstead-spec](../../README.md) on the code. It read the code and
  did not run it. Later, a program [compared the package with the running product](verify/README.md). A script checked that each place in the code exists. Then the agent opened the most important places a
  second time. There can still be mistakes: when you find one, please open an issue.
- **Version:** [`90ad84f78c9f`](https://github.com/louislam/uptime-kuma/tree/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73) of 2026-12-24. The product has changed since then.
- **No security document:** the skills can write one. We left it out on purpose. It says what to test first and where a check
  seems to be missing, so it could help an attacker. Only the people who own a product should make it for that product, and
  keep it private.
- **Not official:** this sample does not come from the Uptime Kuma project, and the project did not review it. The product
  is at [louislam/uptime-kuma](https://github.com/louislam/uptime-kuma). The lines of code that are quoted here are from it. MIT License, Copyright (c) 2021 Louis Lam.
