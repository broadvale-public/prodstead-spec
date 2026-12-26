#!/bin/sh
# run.sh IMAGE PACKAGE [the options of verify]   Memos in a closed network without internet, and the adapter beside it.
set -e; here=$(cd "$(dirname "$0")" && pwd); image=$1; package=$2; shift 2; id=verify-memos-$$
trap 'docker rm -f $id $id-adapter >/dev/null 2>&1; docker volume rm $id >/dev/null 2>&1; docker network rm $id >/dev/null 2>&1' EXIT
docker network create --internal $id >/dev/null; docker volume create $id >/dev/null
docker run -d --name $id --network $id --network-alias memos --memory 512m -v $id:/var/opt/memos -e MEMOS_RATE_LIMIT=false -e MEMOS_ALLOW_PRIVATE_WEBHOOKS=true "$image" >/dev/null
cargo run --quiet --release --manifest-path "$here/../../../check/Cargo.toml" --bin verify -- "$package" "$@" -- docker run -i --rm --name $id-adapter --network $id --network-alias listener --memory 512m \
  -v $id:/data -v "$here":/adapter:ro -e PYTHONDONTWRITEBYTECODE=1 -e FLAT python:3.13-alpine python3 /adapter/adapter.py
