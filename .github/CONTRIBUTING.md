# Contributing

Thank you for helping. This project is specified in its own format, so a change starts in the spec.

1. Read `spec/idea.yaml` and the claims in `spec/features/`.
2. For a new behaviour or a changed rule, open an issue first. Say which claim it adds or changes, and write its cases:
   `given`, `do`, `refuted_when`, `checked_by`.
3. In the pull request, change the spec and the code together. Every new case needs a test that holds the case id in its
   name, or a row in `spec/verify/accepted.yaml` with a person and a reason.
4. Before you push, from the repo top:

   ```sh
   cd app && npm ci && npm run build && npm test && cd ..
   node app/dist/src/cli.js check .
   node app/dist/src/cli.js verify --strict app/test-results/junit.xml
   ```

   All three must pass. CI runs the same steps.

Write docs and messages in plain, short English. Many readers do not have English as their first language.

By contributing you agree that your work is released under the MIT licence of this repo.
