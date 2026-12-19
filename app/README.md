# prodstead-spec

Check a spec written in the prodstead-spec format, and give every case in it a verdict from your test results:
proven, refuted, or not yet checked. When the code changes and the spec does not, the build fails.

```sh
npx prodstead-spec check my-app
npx prodstead-spec verify --strict test-results/junit.xml
npx prodstead-spec report --markdown
```

A test proves a case by holding its id in its name, for example `P2.2 an ended notice keeps its row`. Any test runner
that writes JUnit XML or TAP works.

It is also a library:

```js
import { check, checkDocument, cases, verify, verdictFile, claimVerdict, report } from "prodstead-spec";
```

Functions return data. They do not print, end the process, or write files. TypeScript types are included. The skill
files ship in the package at `prodstead-spec/skills/<name>/SKILL.md`.

Node 22 or later. No network use, no usage data. MIT licence.

The format, a worked example, the skills for coding agents, a comparison with other spec tools, and the status of each
piece are in the repo: https://github.com/broadvale-public/prodstead-spec
