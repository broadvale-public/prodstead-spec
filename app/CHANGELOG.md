# Changelog

## 0.1.1

- The package page on npm has a README, and the package names its repo, homepage and keywords.
- No change to the code.

## 0.1.0

- `check`: the rules of the format, in TypeScript. Milestones, epics and stories are checked only when
  `spec/milestones/` exists.
- `verify`: a verdict for every `build` case from JUnit XML or TAP results, the verdict file, `--strict` and the accept
  file, and a failed run for a test that names a case that is not in the spec.
- `report`: the verdicts as text or markdown.
- The library: `check`, `checkDocument`, `cases`, `verify`, `verdictFile`, `claimVerdict`, `report`, with types.
- The skill files ship in the package.
