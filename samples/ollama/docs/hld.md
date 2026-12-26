# High-level design of Ollama

- **This document covers a part:** the command line, the HTTP API, the model store, and how models get into memory and out.
- Ollama is one Go program. Started as `ollama serve` it is a server. Started with another command it is a client of it.
- The server does no model mathematics itself. It starts one separate process for each loaded model.
- Models are stored like container images: a manifest lists layers, and each file is named by the hash of its content.
- Not covered: the desktop app, the agent, accounts, web search, speech, and the inside of the model processes.

## 1. The system in short

Ollama runs open AI models on the computer of the user. The repo has about 230,000 lines of Go without the tests. This
document is about the packages `cmd`, `server`, `manifest`, `llm` and the client side of `mlxrunner`. In one sentence:
a local HTTP server with a file store on one side and a small process manager on the other.

## 2. What is around it

```mermaid
flowchart LR
  user["User in a terminal"] -->|"commands"| ollama["Ollama"]
  app["App: editor, script, chat screen"] -->|"HTTP and JSON"| ollama
  ollama -->|"pull and push of models"| registry["Registry"]
  ollama -->|"chat with a cloud model"| cloud["ollama.com"]
  ollama -->|"reads free memory"| gpu["GPUs"]
```

| Outside | For what | When it does not answer |
| --- | --- | --- |
| Registry, by default `registry.ollama.ai` ([`manifest/paths.go:25`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/paths.go#L25)) | Manifests and layers, over HTTP | Models on the disk still work. A part of a GGUF layer is tried up to 6 times ([`server/download.go:32`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L32)) |
| `ollama.com` or another remote host | Runs cloud models. The chat is passed on ([`server/routes.go:3262`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3262)) | The client gets the error ([`server/routes.go:3281`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3281)). Local models are not touched |
| GPU drivers | Which GPUs there are, and how much memory is free ([`server/sched.go:133`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L133)) | Not read |

## 3. The parts

| Part | Its job | Built with | Holds data |
| --- | --- | --- | --- |
| Command line | Reads commands, shows progress, keeps the running conversation ([`cmd/cmd.go:2592`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2592)) | Go, cobra | Only while it runs |
| API server | Routes, checks, turns the OpenAI and Anthropic forms into its own ([`server/routes.go:2450-2508`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2450-L2508)) | Go, gin | No |
| Scheduler | Decides which models are in memory ([`server/sched.go:60-82`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L60-L82)) | Go, inside the server | In memory only |
| Model store | Manifests and layers (`manifest/manifest.go`, [`manifest/paths.go:22-29`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/paths.go#L22-L29)) | Plain files | Yes, on the disk |
| llama-server | Runs one GGUF model ([`llm/llama_server.go:489`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L489)) | llama.cpp, C++, with patches of Ollama | The model, and its working memory |
| MLX runner | Runs one safetensors model ([`mlxrunner/client.go:509`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/mlxrunner/client.go#L509)) | The same `ollama` program, with the hidden command `runner`, and the library MLX | The same |

There is no database for this part. The store is a folder, by default `~/.ollama/models` ([`envconfig/config.go:123`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L123)).

## 4. How the parts talk

```mermaid
flowchart TD
  cli["Command line"] -->|"HTTP, streamed JSON lines"| api["API server"]
  apps["Apps"] -->|"HTTP: Ollama, OpenAI or Anthropic form"| api
  api -->|"asks for a running model"| sched["Scheduler"]
  api -->|"reads and writes manifests"| store["Model store"]
  sched -->|"starts, checks, stops"| llama["llama-server, one for each GGUF model"]
  sched -->|"starts, checks, stops"| mlx["MLX runner, one for each safetensors model"]
  api -->|"HTTP on 127.0.0.1"| llama
  api -->|"HTTP on 127.0.0.1"| mlx
  llama -->|"opens the weights file"| store
  mlx -->|"opens the tensor files"| store
```

- The client waits, but it gets the answer in pieces, one JSON object for each line ([`server/routes.go:2688-2739`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2688-L2739)).
- Each model process listens on a free port that the server chose ([`llm/llama_server.go:495-502`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L495-L502), [`mlxrunner/client.go:486-497`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/mlxrunner/client.go#L486-L497)).
- The server reads the log of llama-server to learn how much memory each GPU really gave ([`llm/llama_server.go:3096-3112`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L3096-L3112)).
- The MLX runner stops when its input pipe closes. So it also stops when the server is gone ([`mlxrunner/client.go:161-166`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/mlxrunner/client.go#L161-L166)).

## 5. The data

| Data | Owner | Copies |
| --- | --- | --- |
| Layer | Model store, folder `blobs`, one file for each hash ([`manifest/layer.go:62-73`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/layer.go#L62-L73)) | One, for all models that use it |
| Manifest | Also a file in `blobs`. A name in `manifests-v2` is a link to it ([`manifest/manifest.go:1245-1282`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L1245-L1282)) | On Windows, or when a link cannot be made, the name is a copy |
| Older form of the names | Folder `manifests` | Written after a pull too, so that an older Ollama finds the files ([`manifest/manifest.go:1160-1165`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L1160-L1165)). The new folder is read first ([`manifest/paths.go:118-139`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/paths.go#L118-L139)) |
| Loaded models | Scheduler ([`server/sched.go:75`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L75)) | None. After a restart nothing is loaded |
| Conversation | The client ([`cmd/cmd.go:2121`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2121)) | The server gets all of it with each request |

## 6. Two flows that explain the design

### A question for a model that is not in memory

```mermaid
sequenceDiagram
  participant C as Client
  participant A as API server
  participant S as Scheduler
  participant R as New model process
  C->>A: POST /api/chat with all messages
  A->>A: find the manifest, collect the options
  A->>S: I need this model
  S->>S: compare the need with the free memory
  opt it does not fit
    S->>S: unload one model, wait, compare again
  end
  S->>R: start the process with the weights file
  R-->>S: ready
  S-->>A: here is the model
  A->>R: the messages, or a ready prompt
  R-->>A: pieces of text
  A-->>C: one JSON line for each piece
```

The scheduler works on one waiting request at a time, but requests for loaded models pass by it
([`server/sched.go:70-74`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L70-L74), [`server/sched.go:253-261`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L253-L261), [`server/sched.go:294-426`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L294-L426), [`server/routes.go:3332`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3332)).

### Pull a GGUF model

```mermaid
sequenceDiagram
  participant C as Client
  participant A as API server
  participant G as Registry
  participant D as Model store
  C->>A: POST /api/pull
  A->>G: manifest of this name
  A->>A: is this version of Ollama new enough?
  loop each layer that is not on the disk
    A->>G: up to 16 parts at the same time
    G-->>D: written into one file
    A-->>C: progress
  end
  A->>D: check the hash of each new layer
  A->>D: write the manifest and the name
  A->>D: remove old layers that no name uses
  A-->>C: success
```

The name comes last, so a stopped pull never leaves a name with missing files
([`server/images.go:1199-1347`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1199-L1347), [`server/download.go:278`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L278)). A safetensors model has many small files and takes
another path, in `transfer/` ([`server/images.go:1267-1275`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1267-L1275)).

## 7. How it runs

- **Linux:** the install script makes a systemd service that runs `ollama serve` ([`scripts/install.sh:221-231`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/scripts/install.sh#L221-L231)).
- **macOS and Windows:** the desktop app starts `ollama serve` as its child ([`app/server/server.go:241`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/app/server/server.go#L241)).
- **Container:** an image with the entry point `ollama` and the command `serve` ([`Dockerfile:324-325`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/Dockerfile#L324-L325)).
- **Settings:** environment variables with `OLLAMA_` in front, all in one file ([`envconfig/config.go:321-354`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L321-L354)).
- **Release:** a tag that starts with `v` starts the build ([`.github/workflows/release.yaml:3-6`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/.github/workflows/release.yaml#L3-L6)).
- **llama.cpp** is not in the repo. The build takes the version in the file `LLAMA_CPP_VERSION` and adds the patches in
  `llama/compat` ([`llama/server/CMakeLists.txt:112`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llama/server/CMakeLists.txt#L112), [`llama/compat/README.md:13-14`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llama/compat/README.md#L13-L14)).

## 8. When something fails

| What fails | What stops | What goes on | What is lost |
| --- | --- | --- | --- |
| A model process ends by itself | The answers it was writing. The client gets an error, such as "model runner has unexpectedly stopped" ([`llm/llama_server.go:2276`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L2276)) | The server and the other models. The next request finds that the process does not answer and loads it again ([`server/sched.go:1507-1508`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1507-L1508)) | The rest of the answer |
| Too little GPU memory while loading | This load | One more try. First all other models are unloaded, and the context gets smaller when nobody chose it ([`server/sched.go:377-387`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L377-L387), [`server/sched.go:712-732`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L712-L732)) | The loaded state of the other models |
| Too little memory during an answer | This answer | All loaded models are unloaded when they are idle, and the next request starts clean ([`server/sched.go:1735`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1735)) | The rest of the answer |
| Loading makes no progress for 5 minutes | This load ([`envconfig/config.go:150`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L150), [`llm/llama_server.go:1512-1514`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L1512-L1514)) | The other models | Nothing |
| The network during a pull | This pull | Everything that is local | Nothing. The parts of a GGUF model are used again ([`server/download.go:131-148`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L131-L148)) |
| The server | All answers, and with a normal stop also all model processes ([`server/routes.go:2607-2615`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2607-L2615)) | The files | The loaded state only |

## 9. The decisions that shape it

- **One process for each loaded model.** Probably so that a crash in the model code does not take the server with it.
  It also gives the memory back in a sure way: the process ends ([`server/sched.go:523`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L523)). The price is a slow first answer.
- **Files named by their hash.** A copy of a model costs almost nothing ([`server/images.go:943`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L943)), and many models can share
  the same weights. The price is a search over all manifests before a file may be deleted ([`manifest/manifest.go:608-624`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L608-L624)).
- **The server keeps no conversation.** Probably because this makes every request complete in itself. The price is that
  the client sends more with each message.
- **Two kinds of runner behind one interface.** llama.cpp and MLX look the same to the scheduler
  ([`llm/server.go:59-78`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/server.go#L59-L78)). On a Mac with an Apple chip, MLX is preferred when a model has both ([`manifest/manifest.go:851-857`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L851-L857)).
- **Memory is estimated before loading, and measured after it.** The estimate is high on purpose, as the comment says
  ([`llm/llama_server.go:3075-3077`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L3075-L3077)). So a model may be unloaded although both would have fit.
- **Translate, do not double.** The OpenAI and Anthropic routes end in the same chat handler
  ([`server/routes.go:2495`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2495), [`server/routes.go:2508`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2508)).

## 10. The limits

- **More different models than memory** comes first. Models are loaded one after the other, and each change costs a full
  load. We conclude it from [`server/sched.go:295`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L295) and [`server/sched.go:389-409`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L389-L409).
- **More users of one model:** by default llama-server answers one request at a time, and the others wait
  ([`server/sched.go:565`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L565), [`llm/llama_server.go:1798`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L1798)). `OLLAMA_NUM_PARALLEL` changes it and needs more memory.
- **Longer waiting lines:** when 512 requests wait for a load, the next one gets "server busy" ([`envconfig/config.go:289`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L289), [`server/sched.go:256-260`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L256-L260)).
- **Many more models on the disk:** each removal reads all manifests ([`manifest/manifest.go:435-458`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L435-L458)).

The words "Probably" mark our guesses. Everything else is in the code. See questions 2 and 3 for places where the
documentation and the code say different things about memory.
