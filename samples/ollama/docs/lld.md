# Low-level design of Ollama

- **This document covers a part:** `cmd`, `server`, `manifest`, `llm` and the client side of `mlxrunner`.
- To change what is in memory, read `server/sched.go`. To change what is on the disk, read `server/images.go` and `manifest/`.
- The heart of the scheduler is one map, one queue and a count of users for each loaded model.
- Two locks must be taken in the right order: first `refMu`, then `loadedMu`.
- Not covered: the model code, the renderers and parsers of single models, cloud, speech and the desktop app.

## 1. The map of the code

```mermaid
flowchart TD
  cmd["cmd: commands and terminal chat"] -->|"uses"| api["api: client and types"]
  cmd -->|"serve"| server["server: routes, scheduler, pull"]
  cmd -->|"Modelfile"| parser["parser"]
  server -->|"OpenAI, Anthropic"| middleware["middleware"]
  server --> manifest["manifest: store on the disk"]
  server --> llm["llm: llama-server process"]
  server --> mlxrunner["mlxrunner: MLX process"]
  server --> discover["discover: GPUs"]
  server --> create["create: build a model"]
  create --> manifest
  mlxrunner --> llm
```

`api` and `envconfig` are used by most of the others. `manifest` knows nothing of the server
([`manifest/manifest.go:1-20`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L1-L20), [`server/sched.go:16-30`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L16-L30), [`cmd/cmd.go:1-60`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L1-L60)).

## 2. One request from start to end

```mermaid
sequenceDiagram
  participant H as ChatHandler
  participant M as Model lookup
  participant S as Scheduler
  participant L as LlamaServer
  H->>M: getExistingModelForRunner(name)
  M-->>H: Model, from the manifest or from a loaded runner
  H->>S: scheduleRunnerForModel, then getRunner
  S->>L: newServerFn, Load, WaitUntilRunning
  S-->>H: runnerRef through successCh
  alt native chat
    H->>L: Chat(messages)
  else prompt made by Ollama
    H->>L: Completion(prompt)
  end
  L-->>H: callback for each piece
  H-->>H: channel, then one JSON line each
```

1. The route picks the handler ([`server/routes.go:2487`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2487)).
2. The name becomes a `Model` ([`server/routes.go:3163`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3163)). When the model is loaded and the name still points at the same
   manifest, the object of the runner is used again ([`server/routes.go:1642-1650`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L1642-L1650)).
3. Options are merged. The later one wins: server defaults, defaults from the model's config, parameters of the
   model, options of the request ([`server/routes.go:140-163`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L140-L163)).
4. `getRunner` gives a loaded runner or puts the request into the queue ([`server/sched.go:234-263`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L234-L263)).
5. `chatModeForModel` decides who makes the prompt. A plain GGUF model lets llama-server do it with the template in the
   file. A safetensors model, or one with its own renderer, parser or Go template, gets a prompt from Ollama
   ([`server/routes.go:3017-3047`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3017-L3047)).
6. The pieces go through a channel to `writeChatResponse` ([`server/routes.go:3441-3570`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3441-L3570)).
7. When the request context ends, the scheduler counts the user down ([`server/sched.go:555-559`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L555-L559)).

## 3. The modules

| Module | What it offers | What it uses |
| --- | --- | --- |
| `server/routes.go` | All handlers, `Serve`, error answers | Everything in `server` |
| `server/sched.go` | `getRunner`, `expireRunner`, `loadedModels`, `unloadAllRunners` | `llm`, `mlxrunner`, `discover` |
| `server/images.go` | `PullModel`, `PushModel`, `CopyModel`, `PruneLayers` | `manifest`, `server/download.go`, `transfer` |
| `server/download.go` | `downloadBlob`: one GGUF layer in parts ([`server/download.go:510`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L510)) | The registry |
| `server/create.go` | `CreateHandler`, `createModel` | `create`, `manifest`, `compatmigrate` |
| `manifest/` | Read, write and remove names, select a runner variant | Files only |
| `llm/server.go` | The interface `LlamaServer` with all that the scheduler needs ([`llm/server.go:59-78`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/server.go#L59-L78)) | |
| `llm/llama_server.go` | That interface for llama-server | A process and HTTP |
| `mlxrunner/client.go` | That interface for the MLX runner ([`mlxrunner/client.go:748`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/mlxrunner/client.go#L748)) | A process and HTTP |

## 4. The data

```mermaid
erDiagram
  NAME ||--|| MANIFEST : "is a link to"
  MANIFEST ||--|| CONFIG : "has"
  MANIFEST ||--o{ LAYER : "lists"
  MANIFEST ||--o{ MANIFEST : "variants, in a manifest list"
  NAME {
    string host
    string namespace
    string model
    string tag
  }
  MANIFEST {
    string mediaType
    string runner
    string format
  }
  CONFIG {
    string digest
  }
  LAYER {
    string mediaType
    string digest
    int size
  }
```

- **Types:** [`manifest/manifest.go:43-57`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L43-L57), [`manifest/layer.go:12-19`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/layer.go#L12-L19). The media type says what a layer is: weights, template,
  system message, parameters, messages, license ([`manifest/layer.go:21-37`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/layer.go#L21-L37)).
- **Defaults of a name:** registry host, `library`, `latest` ([`types/model/name.go:52-58`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/types/model/name.go#L52-L58)). Names are equal without
  regard to capital letters ([`types/model/name.go:309-314`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/types/model/name.go#L309-L314)), and the first spelling stays ([`server/routes.go:1674-1735`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L1674-L1735)).
- **Made sure by the file system:** one file for one hash, because the hash is the file name.
- **Made sure by the code only:** the content fits the hash. It is checked after a download ([`server/images.go:1306`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1306)), and for
  a manifest each time it is read ([`manifest/manifest.go:1463-1467`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L1463-L1467)).
- **Manifest list:** one name can hold a variant for each runner. Pull takes only the best one for this
  computer ([`server/images.go:1230-1236`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1230-L1236), [`manifest/manifest.go:851-857`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L851-L857)).

## 5. The states

No field holds the state of a loaded model as one word. It follows from the map, `loading`, `refCount` and the timer.

```mermaid
stateDiagram-v2
  [*] --> Loading: load
  Loading --> InUse: WaitUntilRunning is done
  Loading --> Expired: loading failed
  InUse --> Idle: refCount is 0, timer starts
  Idle --> InUse: useLoadedRunner
  Idle --> Expired: timer, stop or eviction
  InUse --> Expired: refCount is 0 and keep-alive is 0
  Expired --> [*]: unload, removed from the map
```

| Change | The only places |
| --- | --- |
| Into the map | [`server/sched.go:802`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L802) |
| Out of the map | [`server/sched.go:526`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L526) |
| `refCount` up | [`server/sched.go:546`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L546), [`server/sched.go:819`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L819) |
| `refCount` down | [`server/sched.go:445`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L445) |
| Timer starts | [`server/sched.go:454-470`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L454-L470) |
| Keep-alive from a request | [`server/sched.go:552`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L552), [`server/sched.go:576`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L576) |
| Keep-alive to zero | [`server/sched.go:405`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L405), [`server/sched.go:1699`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1699), [`server/sched.go:1742`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1742), [`server/sched.go:1828`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1828) |

## 6. What must happen together

There are no transactions. The order of the writes does the work.

- **Pull:** all layers, then the hash check, then the name ([`server/images.go:1278-1331`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1278-L1331)). When it stops in between, there are only
  layers without a user.
- **A manifest:** the content is stored as a blob, then the name is linked to it through a temporary name and a rename
  ([`manifest/manifest.go:1144-1149`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L1144-L1149), [`manifest/manifest.go:1270-1278`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L1270-L1278)).
- **Remove:** the list of candidates is made first, then the name goes, then the blobs that no other name uses
  ([`manifest/manifest.go:265-274`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L265-L274)).
- **Layers without a user** are removed at the next server start, when they are older than one hour
  ([`server/images.go:1017`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1017)). When one manifest cannot be read, this clean-up is skipped ([`server/routes.go:2549-2550`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2549-L2550)).

## 7. Two at the same time

- **Two pulls of the same GGUF layer** share one download. It goes on until the last caller leaves
  ([`server/download.go:536-557`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L536-L557), [`server/download.go:474-478`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L474-L478)).
- **Two writes of a manifest** wait for each other: `manifestStoreMu` ([`manifest/manifest.go:1141`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L1141)). The lock works inside one process only.
- **Two requests for the same model:** a loaded one serves both. llama-server gets as many at a time as
  `numParallel`, and a semaphore holds the rest ([`llm/llama_server.go:1137`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L1137), [`llm/llama_server.go:2216`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L2216)).
- **Two requests for different models that are not loaded:** one after the other ([`server/sched.go:295`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L295)).
- **Stop during an answer:** keep-alive becomes 0 at once. The unload comes when the last request ends
  ([`server/sched.go:1828-1831`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1828-L1831), [`server/sched.go:446-453`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L446-L453)). A second check catches a new request that comes in between, and tries
  again after 10 ms ([`server/sched.go:478-487`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L478-L487)).
- **Two names with the same weights file** share one process, because the key is the file path ([`server/sched.go:145-155`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L145-L155)).
- **Lock order:** never wait for `refMu` while you hold `loadedMu`. The comment says why ([`server/sched.go:1857-1858`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1857-L1858)).

## 8. The algorithms

**Does the model fit?** ([`server/sched.go:597-634`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L597-L634)) For a GGUF model: need = size of the file + cache for the context +
batch memory. When another model is loaded, there is a GPU, and the need is more than 80% of the free memory, one model
must leave first. For a safetensors model the MLX client compares the known size ([`mlxrunner/client.go:464-484`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/mlxrunner/client.go#L464-L484)).
The free memory is the smaller of what the driver says and what the scheduler has counted ([`server/sched.go:1396-1400`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1396-L1400)).

**Which one leaves?** ([`server/sched.go:1644-1665`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1644-L1665), [`server/sched.go:1767-1779`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1767-L1779)) Sort by keep-alive, short first, and
then by path. Take the first idle one. When none is idle, take the first and wait. The time of the last use plays
no part.

**On which GPU?** ([`server/sched.go:1066-1087`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1066-L1087)) One GPU that has room for all of it, with the same 80% rule. A separate
GPU is better than one inside the processor. When none is large enough, the best group of GPUs of one kind.

**How large is the context?** ([`server/routes.go:2641-2648`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2641-L2648)) By the memory of all GPUs together: from 47 GiB 262144 tokens, from 23
GiB 32768, else 4096. `OLLAMA_CONTEXT_LENGTH`, the
model or the request can say another number. A GGUF model never gets more than it was trained for ([`llm/server.go:110-115`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/server.go#L110-L115)). See question 2.

**What to leave out of a long chat?** ([`server/prompt.go:47-93`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/prompt.go#L47-L93), [`server/routes.go:3668-3725`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3668-L3725)) Drop messages from the front
until the rest fits. Keep all system messages and the last message. An image counts as 768 tokens. Each try renders and
counts the prompt again. For a safetensors model the step is off ([`server/routes.go:3399-3401`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3399-L3401)).

**Is the memory back after an unload?** ([`server/sched.go:1522-1580`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1522-L1580)) On a separate GPU, look every 250 ms until about 75% is
back, for at most 5 seconds. See question 5.

## 9. How errors travel

- Errors of the scheduler become a status in one place: wrong ability 400, not found 404, queue full 503, client gone
  499, all else 500 ([`server/routes.go:3742-3755`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3742-L3755)).
- Before the first piece is sent, an error has its own HTTP status. After it, the status is 200 already, and the error comes as
  a line `{"error": ...}` ([`server/routes.go:2700-2721`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2700-L2721)).
- The last error line of a model process is kept and added to the message for the client ([`llm/llama_server.go:1194-1201`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L1194-L1201)).
- In the terminal, a chat error normally ends the session ([`cmd/interactive.go:688-696`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/interactive.go#L688-L696)).

## 10. The conventions of this code

- **A handler** checks its input and answers with `gin.H{"error": ...}`. Short example: `CopyHandler` ([`server/routes.go:2218-2266`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2218-L2266)).
- **Long work** runs in a goroutine and sends `api.ProgressResponse` to a channel. `streamResponse` or
  `waitForStream` writes it out ([`server/routes.go:1549-1579`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L1549-L1579)).
- **A setting** is a function in `envconfig`, with one line of help in `AsMap` ([`envconfig/config.go:289`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L289), [`envconfig/config.go:342`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L342)).
- **The scheduler can be tested without a GPU**, because its outside calls are fields ([`server/sched.go:77-81`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L77-L81)).
- **Logs** use `slog` with names and values ([`server/sched.go:351`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L351)).

## 11. Where to change what

The copy of the repo that we read has only one commit. So these lists come from the code and not from an old change.

- **A new instruction in the Modelfile:** the list of words ([`parser/parser.go:730-737`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/parser/parser.go#L730-L737)), its meaning
  ([`parser/parser.go:67-175`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/parser/parser.go#L67-L175)), a field in `CreateRequest` ([`api/types.go:851`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/api/types.go#L851)), a layer or a config field
  ([`create/manifest.go:178`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/create/manifest.go#L178)), reading it back ([`server/images.go:764`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L764)), and `docs/modelfile.mdx`.
- **A new option for running a model:** [`api/types.go:1375`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/api/types.go#L1375), the arguments of the process ([`llm/llama_server.go:509-568`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L509-L568)), and
  the rule that says when a loaded model must be loaded again ([`server/sched.go:1472-1505`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1472-L1505)).
- **Another rule for who leaves the memory:** [`server/sched.go:1644-1665`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1644-L1665), and the test [`server/sched_test.go:929`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched_test.go#L929).

## 12. The tests

- **Unit tests** need no model: `go test ./...` ([`docs/development.md:170-176`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/docs/development.md#L170-L176)). The scheduler has 54 in `server/sched_test.go`, with a
  false GPU ([`server/sched_test.go:1505-1511`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched_test.go#L1505-L1511)). Going back to an older version of the store has its own tests
  ([`manifest/downgrade_test.go:152`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/downgrade_test.go#L152)).
- **Integration tests** start a real server and use real models. They need the tag `integration` and one more tag
  ([`integration/README.md:5-11`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/integration/README.md#L5-L11)).
- **Not found:** a test in `server/` that checks which layer is in the manifest after the correction in question 1.

Left out: nothing of the outline. Nobody ran the tests for this document.
