# Compare Memos with its package

Three commands, from the top of this repo. You need Docker, git and Rust.

```
git clone https://github.com/usememos/memos /tmp/memos && git -C /tmp/memos checkout -q d45e355
docker build -t memos-sample --build-arg VERSION=26.12.26-dev.d45e355 -f /tmp/memos/scripts/Dockerfile /tmp/memos
FLAT=1 samples/memos/verify/run.sh memos-sample samples/memos/product.package --requests 2000
```

- [adapter.py](adapter.py) knows how to ask Memos for each step, and how to read its database.
- [run.sh](run.sh) starts Memos in a network without internet, and removes everything at the end.
- `FLAT=1` makes no reply to a comment. Without it you see the one difference that the package cannot say: replies go away
  with a comment at any depth.
- Two settings of Memos are changed for the test: no limit on the number of requests, and webhooks may go to a private address.

We planted ten faults in copies of Memos, such as "a visitor can read a protected memo". Each one was found.

## About this sample

- **How it was made:** an AI agent used the two skills of [prodstead-spec](../../README.md) on the code. It read the code and
  did not run it. Later, a program [compared the package with the running product](verify/README.md). A script checked that each place in the code exists. Then the agent opened the most important places a
  second time. There can still be mistakes: when you find one, please open an issue.
- **Version:** [`d45e355dfd0b`](https://github.com/usememos/memos/tree/d45e355dfd0b7c292b8e25dfdbf005816b562613) of 2026-12-26. The product has changed since then.
- **No security document:** the skills can write one. We left it out on purpose. It says what to test first and where a check
  seems to be missing, so it could help an attacker. Only the people who own a product should make it for that product, and
  keep it private.
- **Not official:** this sample does not come from the Compare Memos with its package project, and the project did not review it. The product
  is at [usememos/memos](https://github.com/usememos/memos). The lines of code that are quoted here are from it. MIT License, Copyright (c) 2025 Memos.
