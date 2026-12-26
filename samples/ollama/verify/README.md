# Compare Ollama with its package

Three commands, from the top of this repo. You need Docker, git and Rust. You need no GPU and no real model.

```
git clone https://github.com/ollama/ollama /tmp/ollama && git -C /tmp/ollama checkout -q 09eb4b8
docker build -t ollama-sample -f samples/ollama/verify/Dockerfile /tmp/ollama
SIMPLE=1 samples/ollama/verify/run.sh ollama-sample samples/ollama/product.package --requests 2000
```

- [Dockerfile](Dockerfile) builds only the Go program: the server and the command `ollama`. It does not build llama.cpp or MLX.
- [runner.py](runner.py) plays `llama-server`, the program that Ollama starts for each GGUF model. It says "loading", "ready",
  or two fixed words. So the scheduler of Ollama is real here, and the answers of the models are not.
- [adapter.py](adapter.py) knows how to ask Ollama for each step. It reads the manifests and the layers from the disk, and the
  loaded models from the runners and `/api/ps`. It also plays the registry, and it makes very small GGUF files.
- [run.sh](run.sh) starts Ollama in a network without internet, and removes everything at the end. When Docker has no free
  addresses, give it some, such as `SUBNET=10.231.1.0/28`.
- `SIMPLE=1` leaves out three cases that the package does not say: a new create with the same system message, removing a
  name whose old version is still in memory, and a second
  request to a model that is busy. [evidence.md](../evidence.md) explains them under "Nearly exact".
- Three settings of Ollama are changed: at most 2 loaded models, 4 requests at the same time for one model, and no cloud.

We planted five faults in copies of Ollama. Each one was found:

| Fault | Found by |
| --- | --- |
| An empty line in the system message is lost | `create-model-again` |
| `ollama rm` leaves the layers on the disk | `remove-model` |
| The clean-up also takes layers that another name uses | four flows, and the statement `a-shared-layer-stays` |
| The keep-alive of a request is ignored when the model is in memory | two flows, and the statement `an-idle-model-leaves-on-time` |
| `ollama stop` breaks off an answer | only the statement `a-busy-model-ends-its-answer` |

A sixth change removed only the second of two checks before a model is unloaded. The first check still did the work, so the
product behaved the same, and nothing was refuted.
