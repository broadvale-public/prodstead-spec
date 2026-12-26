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
