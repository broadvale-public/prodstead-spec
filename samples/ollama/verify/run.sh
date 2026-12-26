#!/bin/sh
# run.sh IMAGE PACKAGE [the options of verify]   Ollama in a closed network without internet, and the adapter beside it.
set -e; here=$(cd "$(dirname "$0")" && pwd); image=$1; package=$2; shift 2; id=verify-ollama-$$; root=${ROOT:-$here/../../..}
trap 'x=$?; set +e; docker rm -f $id $id-adapter >/dev/null 2>&1; docker volume rm $id >/dev/null 2>&1; docker network rm $id >/dev/null 2>&1; exit $x' EXIT
docker network create --internal ${SUBNET:+--subnet $SUBNET} $id >/dev/null; docker volume create $id >/dev/null
docker run -d --name $id --network $id --network-alias registry.ollama.ai --memory 400m --init -v $id:/data -v "$here/runner.py":/usr/local/lib/ollama/llama-server:ro \
  -e OLLAMA_MODELS=/data/models -e OLLAMA_MAX_LOADED_MODELS=2 -e OLLAMA_NUM_PARALLEL=4 -e OLLAMA_NO_CLOUD=1 "$image" \
  sh -c 'while :; do sh -c "echo \$\$ > /data/pid; exec ollama serve"; done' >/dev/null
cargo run --quiet --release --manifest-path "$root/check/Cargo.toml" --bin verify -- "$package" "$@" -- docker run -i --rm --name $id-adapter --network container:$id --pid container:$id --memory 300m \
  -v $id:/data -v "$here":/adapter:ro -e PYTHONDONTWRITEBYTECODE=1 -e SIMPLE -e TRACE "$image" python3 /adapter/adapter.py
if [ -n "$LOG" ]; then docker logs $id > "$LOG" 2>&1; fi
