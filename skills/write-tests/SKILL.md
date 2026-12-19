---
name: write-tests
description: Fill one pending test that the tests command wrote, then read the verdict from verify.
---

# Fill a pending test

The command `prodstead-spec tests` writes a pending test for each build case that no test names yet. You fill one test. The package does not call a model.

## Steps

1. Run `prodstead-spec tests --runner <id> --out <folder>` if the pending files are not there yet.
2. Open one pending test. Keep the case id in the test name.
3. Set up the `given`.
4. Do the `do`.
5. Assert that the `refuted_when` observation is not seen. The test must fail when the code shows that observation. An assertion that cannot fail is not a test.
6. Remove the pending mark (`it.todo`, `{ todo: true }`, `pytest.mark.skip` or `t.Skip`).
7. Run the test.
8. Run `prodstead-spec verify` on the result file and read the verdict.

## Rules

- Do not change the case text to make a test pass. A case that is wrong is changed with a change file.
- Do not remove the case id from the test name.
- A skipped test gives the case no verdict. The case stays not yet checked until this test runs and passes or fails.
