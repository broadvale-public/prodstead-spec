#!/bin/sh
# run.sh IMAGE PACKAGE [the options of verify]   Umami and PostgreSQL in a closed network without internet, and the adapter beside them.
# CHECK is the folder "check" of prodstead-spec, when it is not three levels above this file.
set -e; here=$(cd "$(dirname "$0")" && pwd); image=$1; package=$2; shift 2; id=verify-umami-$$
trap 'set +e; docker rm -fv $id $id-db $id-adapter >/dev/null 2>&1; for n in 1 2 3 4 5; do docker network rm $id >/dev/null 2>&1 && break; sleep 1; done' EXIT
printf 'FROM python:3.13-alpine\nRUN pip install --no-cache-dir "psycopg[binary]==3.3.11"\n' | docker build -q -t verify-umami-adapter - >/dev/null
docker network create --internal --subnet 10.219.$(($$ % 250)).0/28 $id >/dev/null   # a small one, because Docker has only about 30 of its usual size
docker run -d --name $id-db --network $id --network-alias db --memory 256m --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=test postgres:16-alpine -c fsync=off >/dev/null
until docker exec $id-db pg_isready -q -h 127.0.0.1 -U postgres 2>/dev/null; do sleep .3; done
docker run -d --name $id --network $id --network-alias umami --memory 640m -e DATABASE_URL=postgresql://postgres:test@db:5432/postgres \
  -e APP_SECRET=only-for-this-test "$image" >/dev/null
cargo run --quiet --release --manifest-path "${CHECK:-$here/../../../check}/Cargo.toml" --bin verify -- "$package" "$@" -- docker run -i --rm --name $id-adapter \
  --network $id --memory 128m -v "$here":/adapter:ro -e PYTHONDONTWRITEBYTECODE=1 -e OLD_TOKENS verify-umami-adapter python3 /adapter/adapter.py
