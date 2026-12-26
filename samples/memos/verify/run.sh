#!/bin/sh
# run.sh IMAGE PACKAGE [the options of verify]   Memos in a closed network without internet, and the adapter beside it.
set -e; here=$(cd "$(dirname "$0")" && pwd); image=$1; package=$2; shift 2; id=verify-memos-$$
# The adapter container may still be going away, so try again until the network and the volume are free.
clean() { set +e; for n in 1 2 3 4 5 6; do docker rm -f $id $id-adapter; docker network rm $id; docker volume rm $id && break; sleep 1; done >/dev/null 2>&1; }
trap clean EXIT
docker network create --internal $id >/dev/null; docker volume create $id >/dev/null
docker run -d --name $id --network $id --network-alias memos --memory 512m -v $id:/var/opt/memos -e MEMOS_RATE_LIMIT=false -e MEMOS_ALLOW_PRIVATE_WEBHOOKS=true "$image" >/dev/null
cargo run --quiet --release --manifest-path "$here/../../../check/Cargo.toml" --bin verify -- "$package" "$@" -- docker run -i --rm --name $id-adapter --network $id --network-alias listener --memory 512m \
  -v $id:/data -v "$here":/adapter:ro -e PYTHONDONTWRITEBYTECODE=1 -e FLAT python:3.13-alpine python3 /adapter/adapter.py
