# Compare Umami with its package

Three commands, from the top of this repo. You need Docker, git and Rust.

```
git clone https://github.com/umami-software/umami /tmp/umami && git -C /tmp/umami checkout -q 71b7be5
docker build -t umami-sample --build-arg SKIP_BUILD_GEO=1 /tmp/umami
samples/umami/verify/run.sh umami-sample samples/umami/product.package --requests 2500
```

- [adapter.py](adapter.py) knows how to ask Umami for each step, and how to read its database.
- [run.sh](run.sh) starts Umami and PostgreSQL in a network without internet, and removes both at the end. It also builds a small
  image for the adapter: Python with `psycopg`, which reads PostgreSQL. This image stays.
- `SKIP_BUILD_GEO=1` leaves out the file that finds the country of an address. The requests bring the country in a header.
- `OLD_TOKENS=1` in front of the last command also sends events with the token of a visitor who is gone. Then you see the one
  difference that is a question for the product: [question 6](../questions.md).
- Umami decides from the browser of the visitor, and from what it knows already, which step a request is. When a request would be another
  step than the asked one, the adapter leaves it out. The requests under `other` have no such rule.
- An administrator changes the roles in the teams from time to time. The package has no flow for that.

We planted five faults in copies of Umami, one in each: a team member who may only look can change a website, the part of a path
after `#` is lost, shares stay after their website is deleted, a guest reads events that are not shared, and a visit with an event
counts as a bounce. Each one was found.
