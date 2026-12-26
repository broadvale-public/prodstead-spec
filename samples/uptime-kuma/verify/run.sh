#!/bin/sh
# run.sh IMAGE PACKAGE [the options of verify]   Uptime Kuma in a closed network without internet, and the adapter beside it.
set -e; here=$(cd "$(dirname "$0")" && pwd); image=$1; package=$2; shift 2; id=verify-uptime-kuma-$$
root=${ROOT:-$here/../../..}
# The adapter container may still be going away, so try again until the network and the volume are free.
clean() { set +e; for n in 1 2 3 4 5 6; do docker rm -f $id $id-adapter; docker network rm $id; docker volume rm $id && break; sleep 1; done >/dev/null 2>&1; }
trap clean EXIT
docker network create --internal $id >/dev/null; docker volume create $id >/dev/null
docker run -d --name $id --network $id --network-alias kuma --memory 400m -v $id:/app/data -v "$here/peek.js":/peek/peek.js:ro -e NODE_OPTIONS="--require /peek/peek.js" -e TZ=UTC \
  -e UPTIME_KUMA_DB_TYPE=sqlite -e UPTIME_KUMA_DISABLE_LEAK_PWD_CHECK=1 -e UK_INITIAL_ADMIN_USERNAME=root -e UK_INITIAL_ADMIN_PASSWORD=Verify-123456 "$image" >/dev/null
cargo run --quiet --release --manifest-path "$root/check/Cargo.toml" --bin verify -- "$package" "$@" -- docker run -i --rm --name $id-adapter --network $id --network-alias listener --memory 200m \
  -v $id:/data -v "$here":/adapter:ro -e PYTHONDONTWRITEBYTECODE=1 -e KNOWN -e TZ=UTC python:3.13-alpine python3 /adapter/adapter.py || { code=$?; [ -z "$LOG" ] || docker logs $id >"$LOG" 2>&1; exit $code; }
