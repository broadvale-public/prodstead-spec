#!/bin/sh
# run.sh IMAGE PACKAGE [the options of verify]   The app, the browsers and the adapter in one container, in a network without internet.
set -e; here=$(cd "$(dirname "$0")" && pwd); image=$1; package=$2; shift 2; id=verify-excalidraw-$$
trap 'set +e; docker rm -f $id >/dev/null 2>&1; for i in 1 2 3 4 5; do docker network rm $id >/dev/null 2>&1 && break; sleep 1; done' EXIT
docker network create --internal $id >/dev/null   # with "--network none" the browser says that it is offline, and the button to share goes away
cargo run --quiet --release --manifest-path "$here/../../../check/Cargo.toml" --bin verify -- "$package" "$@" -- docker run -i --rm --name $id --network $id \
  --memory 1400m --shm-size 256m -v "$here/adapter.py":/adapter.py:ro -e PYTHONDONTWRITEBYTECODE=1 -e ALL "$image" python3 -I /adapter.py
