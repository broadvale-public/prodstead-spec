# Compare Uptime Kuma with its package

Three commands, from the top of this repo. You need Docker, git and Rust.

```
git clone https://github.com/louislam/uptime-kuma /tmp/uptime-kuma && git -C /tmp/uptime-kuma checkout -q 90ad84f
docker build -t uptime-kuma-sample -f samples/uptime-kuma/verify/Dockerfile /tmp/uptime-kuma
KNOWN=1 samples/uptime-kuma/verify/run.sh uptime-kuma-sample samples/uptime-kuma/product.package --requests 1500
```

- [adapter.py](adapter.py) knows how to ask Uptime Kuma for each step, and how to read its database. The dashboard has no HTTP API, so
  it speaks socket.io.
- [peek.js](peek.js) runs inside the server. It reads when the next check of a monitor is planned, because only the memory of the server
  knows it. It also lets a timer run out early, starts the nightly job, and stores old beats for that job. It changes no code.
- [run.sh](run.sh) starts Uptime Kuma in a network without internet, and removes everything at the end.
- [Dockerfile](Dockerfile) builds the server without the web app, Chromium and MariaDB.
- `KNOWN=1` leaves out the differences that `evidence.md` and `questions.md` already name. Without it you see them.

**How a check is compared.** The adapter is also the website that the monitors check. It holds each answer until `verify` asks for the check. So
one check is one request, and nobody waits for a clock. A group, and a monitor in a running window, ask no website. Their first beat
comes at once, and the adapter shows it when `verify` asks for the check.

**Few of each thing.** The adapter stops at 3 pages, 4 push monitors and 10 others, so that they meet often.

One setting is changed for the test: the server does not ask the internet if the password is a known one.

We planted ten faults in copies of Uptime Kuma, such as "a paused monitor is still checked". Each one was found.
