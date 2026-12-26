# Ollama

Ollama is a program that downloads open AI models and runs them on your own computer, so that you can chat with them or
use them from your own code.

## In two minutes

- **The server remembers no conversation.** With each new message, `ollama run` sends all the earlier ones again
  ([`cmd/cmd.go:2118-2126`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2118-L2126)).
- **`ollama cp` does not copy the weights.** It writes a small file, the manifest, under a second name. Both names use the
  same large files ([`server/images.go:921-944`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L921-L944)).
- **Each loaded model is a process of its own.** The server starts it, talks to it over HTTP, and gets the memory back by
  ending it ([`llm/llama_server.go:489-594`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L489-L594), [`mlxrunner/client.go:509`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/mlxrunner/client.go#L509)).
- **`ollama stop` is an empty question.** The command sends no text and the keep-alive time zero, and the server unloads the
  model ([`cmd/cmd.go:689-701`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L689-L701), [`server/routes.go:480-492`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L480-L492)).
- **When the memory is full, the shortest keep-alive goes first.** Idle models leave before busy ones. Which model was used
  last does not count ([`server/sched.go:1644-1665`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1644-L1665), [`server/sched.go:1767-1779`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1767-L1779)).
- **A long chat loses its oldest messages, but never its system message.** With a GGUF model, the server drops messages from
  the front until the rest fits ([`server/routes.go:3668-3725`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3668-L3725)).

## The product in one picture

```mermaid
flowchart TD
  cli["Command line"] -->|"HTTP"| api["API server"]
  apps["Your apps"] -->|"HTTP: Ollama, OpenAI or Anthropic form"| api
  api -->|"pull, push"| registry["Registry"]
  api -->|"names and manifests"| store["Models on the disk"]
  api -->|"I need this model"| sched["Scheduler"]
  sched -->|"starts and stops"| llama["llama-server, one for each GGUF model"]
  sched -->|"starts and stops"| mlx["MLX runner, one for each safetensors model"]
  llama -->|"reads the weights"| store
  mlx -->|"reads the weights"| store
```

From [`server/routes.go:2450-2508`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2450-L2508), [`server/sched.go:564-660`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L564-L660), [`server/images.go:1199-1347`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1199-L1347).

## Read more

| File | For whom | Open it for |
| --- | --- | --- |
| [docs/user-flows.md](docs/user-flows.md) | Product owners, designers, new people | What happens between `ollama run` and the first answer, as a picture |
| [docs/hld.md](docs/hld.md) | Architects | What goes on and what is lost when a part fails |
| [docs/lld.md](docs/lld.md) | Engineers who will change the code | How the scheduler decides which model leaves the memory |
| [product.package](product.package) | People who build with AI agents | The whole part as 21 exact flows that a program can check |
| [questions.md](questions.md) | People who work on Ollama | Nine points where the code and the documentation, or two parts of the code, disagree |
| [evidence.md](evidence.md) | Everybody who wants to check us | The file, the line and the words behind each fact |

## What it covers

**Read:** the command line, the HTTP API, pulling and storing models, creating a model, a chat, and how the server loads,
keeps and unloads models. That is 22 of the 41 routes of the server, and 11 of the 18 commands.

**Not read, or read only in part:** the mathematics inside the models, the desktop app, the agent, `ollama launch`,
accounts, web search, speech, and the text formats of single models. The facts come from reading the code. Later, a program
[compared the package with the running product](verify/README.md), without a real model and without a GPU.

## About this sample

- **How it was made:** an AI agent used the two skills of [prodstead-spec](../../README.md) on the code. It read the code and
  did not run it. Later, a program [compared the package with the running product](verify/README.md). A script checked that each place in the code exists. Then the agent opened the most important places a
  second time. There can still be mistakes: when you find one, please open an issue.
- **Version:** [`09eb4b80afb0`](https://github.com/ollama/ollama/tree/09eb4b80afb0ea8b8cb321362421c0c16d0451f9) of 2026-12-25. The product has changed since then.
- **No security document:** the skills can write one. We left it out on purpose. It says what to test first and where a check
  seems to be missing, so it could help an attacker. Only the people who own a product should make it for that product, and
  keep it private.
- **Not official:** this sample does not come from the Ollama project, and the project did not review it. The product
  is at [ollama/ollama](https://github.com/ollama/ollama). The lines of code that are quoted here are from it. MIT License, Copyright (c) Ollama.
