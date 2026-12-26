# User flows of Ollama

- **This document covers a part:** the models on the disk, the models in memory, and a chat on this computer.
- Ollama downloads an AI model once, starts it when somebody asks something, and unloads it when nobody does.
- A person uses the command line. An app uses the HTTP API. Both reach the same server.
- The conversation is kept by the client. The server keeps the models.
- Not covered: accounts, web search, speech, the desktop app, the agent, and `ollama launch`.

## 1. The product in short

People use Ollama to run an open model on their own computer. They type `ollama run` and a model name, and then they
chat. Developers call the same server over HTTP from their own program.

There are two places to meet it: a command-line tool, and a server that waits on port 11434 of the same computer. The
command-line tool does almost all its work by calling that server.

*In the code: [`cmd/cmd.go:2873-2892`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2873-L2892), [`server/routes.go:2450-2508`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2450-L2508), [`envconfig/config.go:336`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L336).*

## 2. The actors

| Actor | What they come to do |
| --- | --- |
| user | Downloads, creates, lists and removes models. Chats in the terminal. |
| app | An editor, a script or a chat screen. It sends messages and shows the answer. It can also do what the user does. |
| idle-model | Not a person. When nobody has used a model for its keep-alive time, the server unloads it. |

An app can speak in one of three forms: Ollama's own, the one of OpenAI, or the one of Anthropic. All three end in the
same chat.

*In the code: [`server/routes.go:2460-2508`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2460-L2508), [`server/sched.go:454-466`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L454-L466).*

## 3. All flows

| Flow | Who | Where it starts | What is different after it |
| --- | --- | --- | --- |
| pull-model | user, app | `ollama pull`, `POST /api/pull`, or `ollama run` with a new name | The model is on the disk |
| pull-model-again | user, app | The same, with a name that is there | The name has the newest version |
| create-model, create-from-model | user, app | `ollama create`, `POST /api/create`, `/save` in a chat | There is a new name with its own settings |
| create-model-again | user, app | The same, with a name that is there | The name has the new settings. Old files that nobody uses are gone |
| copy-model | user, app | `ollama cp`, `POST /api/copy` | A second name for the same files |
| copy-over-a-model | user, app | The same, with a second name that is there | The second name shows the new model. Its old files stay until a later start of the server |
| list-models, show-model | user, app | `ollama ls`, `ollama show`, `GET /api/tags`, `POST /api/show` | Nothing |
| push-model | user, app | `ollama push`, `POST /api/push` | Others can pull the model |
| remove-model | user, app | `ollama rm`, `DELETE /api/delete` | The name is gone, and the files that only it used. The command also unloads the model |
| load-model | user, app | The first question, or an empty request | The model is in memory |
| make-room | user, app | The same, when the memory is full | One idle model left the memory. When that is not enough, one more leaves |
| chat, chat-with-keep-alive | user, app | `ollama run`, `POST /api/chat` | Nothing is stored. The unload time starts again, with the new keep-alive when the client gave one |
| stop-model, stop-busy-model | user, app | `ollama stop`, or an empty request with `keep_alive` 0 | The model leaves the memory, when it is busy after its last answer |
| see-loaded-models | user, app | `ollama ps`, `GET /api/ps` | Nothing |
| unload-idle-model | idle-model | By itself | The memory is free again |
| start-server | user | `ollama serve` | The server answers. Files that no name uses are gone, when they are older than one hour |
| stop-server | user | Ctrl+C, or a stop of the service | No model is in memory. Open answers are cut off |

*In the code: [`server/routes.go:2460-2508`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2460-L2508), [`cmd/cmd.go:2873-2892`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2873-L2892), [`server/routes.go:2553`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2553),
[`server/routes.go:2606-2615`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2606-L2615), [`server/images.go:921-944`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L921-L944).*

## 4. The main flows

### Run a model for the first time

1. The user types `ollama run` and a name.
2. When the model is not on the disk, it is downloaded. The user sees the progress.
3. The model is loaded into memory. The user sees a small moving sign.
4. The prompt `>>>` appears, and the user can write.

```mermaid
flowchart TD
  start["User types: ollama run name"] --> here{"Is the model on the disk?"}
  here -->|"no"| find{"Does the registry have it?"}
  find -->|"no"| missing["An error says why"]
  find -->|"yes"| fits{"Is this Ollama new enough for it?"}
  fits -->|"no"| old["The user is told which version it needs"]
  fits -->|"yes"| download["Download, with progress"]
  download --> load["Load it into memory"]
  here -->|"yes"| load
  load -->|"works"| ready["The user can write"]
  load -->|"fails"| broken["An error says why"]
```

**What is stored:** the layers of the model, and last the name. When the download is stopped before the end, there is
no name yet, and the parts stay on the disk. For a GGUF model, the next pull continues from them. The clean-up at the next start of the
server removes parts that are older than one hour.

**What can stop it:** no server is running. On macOS and Windows the command tries to start the desktop app. On Linux it
tells the user to run `ollama serve`.

*In the code: [`cmd/cmd.go:807-832`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L807-L832), [`cmd/cmd.go:1036-1062`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L1036-L1062), [`server/images.go:1257`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1257), [`server/images.go:1326-1328`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1326-L1328),
[`server/images.go:1433`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1433), [`server/download.go:131-148`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L131-L148), [`server/images.go:1017-1031`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1017-L1031), [`cmd/cmd.go:2412-2416`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2412-L2416),
[`cmd/start_default.go:13`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/start_default.go#L13).*

### Chat

1. The user writes a message. The answer appears piece by piece.
2. The next message is sent together with all the ones before it. So the model "remembers".
3. Ctrl+C stops an answer. The chat goes on.
4. `/save name` makes a new model from the settings and the messages of this chat. `/save file.json` writes them to a file.

```mermaid
flowchart TD
  write["User writes a message"] --> loaded{"Is the model in memory?"}
  loaded -->|"yes"| long{"Does the conversation fit?"}
  loaded -->|"no"| wait["The question waits while the model loads"]
  wait --> long
  long -->|"yes"| answer["The answer appears piece by piece"]
  long -->|"no"| shorten["The oldest messages are left out"]
  shorten --> answer
  answer --> write
  loaded -->|"too many wait already"| busy["The user is told: server busy, please try again"]
```

**What is stored:** nothing on the server. The messages live in the terminal, or in the app.

**When the conversation is too long:** for a GGUF model, the server leaves out the oldest messages until the rest fits.
System messages always stay, and so does the last message. The user is not told. This step is not done for a
safetensors model. What its runner does with a text that is too long: not read.

**What happens after it:** the model stays in memory for 5 minutes, or for the time that the client gave.

*In the code: [`cmd/interactive.go:686-699`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/interactive.go#L686-L699), [`cmd/interactive.go:387-413`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/interactive.go#L387-L413), [`cmd/cmd.go:2141-2150`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2141-L2150), [`server/routes.go:3398-3401`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3398-L3401),
[`server/routes.go:3668-3725`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3668-L3725), [`server/prompt.go:47-93`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/prompt.go#L47-L93), [`server/sched.go:121`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L121), [`envconfig/config.go:130`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L130).*

### Make your own version of a model

1. The user writes a small text file, the Modelfile. It names a base model and, for example, a system message.
2. `ollama create name -f Modelfile` makes the new name.
3. The files of the base model are not copied. The new name points at them and adds a few small files.

```mermaid
flowchart TD
  file["User writes a Modelfile"] --> create["ollama create name"]
  create --> base{"What does FROM name?"}
  base -->|"a model"| reuse["Its files are used again"]
  base -->|"a file or a folder with weights"| add["The weights are added to the store"]
  base -->|"nothing"| refuse["The user is told what is missing"]
  reuse --> small["The settings become small files"]
  add --> small
  small --> name["The new name is written"]
```

**What can stop it:** LoRA adapters are not supported any more. The precision of a GGUF model cannot be changed here.
The user is told so.

*In the code: [`cmd/cmd.go:212-232`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L212-L232), [`server/create.go:213-281`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L213-L281), [`server/create.go:915-951`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L915-L951), [`server/create.go:107-109`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L107-L109),
[`server/create.go:840-842`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L840-L842), [`cmd/cmd.go:285`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L285).* See question 1.

### Leave the memory

A model leaves the memory in one of three ways: its time is over, the user stops it, or another model needs the place.
A model that is writing an answer finishes it first.

```mermaid
flowchart TD
  used["The last answer has ended"] --> timer["The keep-alive time runs, 5 minutes by default"]
  timer -->|"a new question"| again["The time starts again after the answer"]
  again --> timer
  timer -->|"time is over"| gone["The model leaves the memory"]
  timer -->|"user stops it"| gone
  timer -->|"another model needs the place"| gone
  gone -->|"next question"| reload["It is loaded again, and the first answer takes longer"]
```

*In the code: [`server/sched.go:446-471`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L446-L471), [`server/sched.go:478-487`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L478-L487), [`server/sched.go:389-409`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L389-L409), [`server/routes.go:481-492`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L481-L492).*
See question 4 about removing a model that is in memory, and question 8 about a stop while the model is loading.

## 5. The life of things

A model on the disk has no states: its name is there or not. A loaded model has a life:

```mermaid
stateDiagram-v2
  [*] --> Loading: first question, or an empty request
  Loading --> Busy: ready, the first request takes it
  Loading --> [*]: loading failed
  Busy --> Idle: the last request ended
  Idle --> Busy: a new request
  Idle --> [*]: time is over, stopped, or place is needed
  Busy --> [*]: keep-alive is zero and the last request ended
```

`ollama ps` shows a model that is on its way out as "Stopping...". The package has the states loading and ready. Busy
and idle are the number of requests, which the server counts.

*In the code: [`server/sched.go:1408-1423`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1408-L1423), [`server/sched.go:806-827`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L806-L827), [`server/sched.go:428-538`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L428-L538), [`cmd/cmd.go:1307-1313`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L1307-L1313).*

## 6. What the product does not let you do

- You cannot continue a conversation from the server's memory. The client must send the messages again.
- You cannot create a model with a LoRA adapter.
- You cannot make a GGUF model smaller while you create it. The message says to use the tools of llama.cpp first.
- You cannot load two models at the same moment. The second one waits. Models that are in memory already do answer.

*In the code: [`cmd/cmd.go:2118-2126`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2118-L2126), [`server/create.go:107-109`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L107-L109), [`server/create.go:840-842`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L840-L842), [`server/sched.go:70-74`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L70-L74).*
