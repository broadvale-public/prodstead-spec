# Questions for the owners of Ollama

Nine points where the product seems to disagree with itself. Most were found by reading. Later we ran the server in a closed
network, with a small program in the place of llama-server. "Seen by" says what the run showed.
There may be a good reason for each one that is not written in the repo.

## 1. A corrected Llama 3 file is made at create, and the manifest seems to keep the old one

- **What happens:** when a GGUF file misses some Llama 3 metadata, `createModel` writes a corrected copy of the layer. But the layer was added to the list for the manifest some lines before that, as a copy. So the new model still points at the file without the correction, and the corrected file has no name that uses it. A user probably sees nothing, because the layer in `llama/compat` corrects this kind of file again when it is loaded. But its README says that new models should be right on the disk.
- **Where:** [`server/create.go:854`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L854), [`server/create.go:860-866`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L860-L866), [`server/model.go:19-20`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/model.go#L19-L20), [`llama/compat/llama-ollama-compat.cpp:1299-1310`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llama/compat/llama-ollama-compat.cpp#L1299-L1310), [`llama/compat/README.md:9-11`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llama/compat/README.md#L9-L11)
- **Seen by:** a run. We created a model from a small file that has the Llama 3 tokens and misses the metadata. Two files were on the disk after it. The manifest pointed at the first one, without the correction. No name used the corrected file.
- **Question:** should the corrected layer be the one in the manifest, or is this step not needed any more?
- **Answer:**

## 2. The documentation gives three different sizes for the default context

- **What happens:** the FAQ says 4096 tokens. The Modelfile page says 2048. The page about context length says 4k, 32k or 256k, by the memory of the GPUs, and the code does that. The Modelfile page also gives 0 as the default `seed`, and the code has -1.
- **Where:** [`docs/faq.mdx:50`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/docs/faq.mdx#L50), [`docs/modelfile.mdx:148`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/docs/modelfile.mdx#L148), [`docs/modelfile.mdx:152`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/docs/modelfile.mdx#L152), [`docs/context-length.mdx:9-11`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/docs/context-length.mdx#L9-L11), [`server/routes.go:2641-2648`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2641-L2648), [`api/types.go:1390`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/api/types.go#L1390)
- **Seen by:** a run, for a computer without a GPU. The model got a context of 4096 tokens, and the server sent the seed -1. The two larger sizes need a GPU, so nobody ran them.
- **Question:** may the FAQ and the Modelfile page point to the page about context length?
- **Answer:**

## 3. The help text for the number of loaded models says "per GPU", and the code counts all of them

- **What happens:** `ollama serve --help` calls `OLLAMA_MAX_LOADED_MODELS` the "maximum number of loaded models per GPU". The code compares the value with the number of all loaded models. With two GPUs and the value 2, at most two models are loaded, and not four. The FAQ says it like the code. The FAQ also says that Windows with Radeon has a default of 1, and no such case was found in `server/`, `discover/` or `envconfig/`.
- **Where:** [`envconfig/config.go:340`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L340), [`server/sched.go:326`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L326), [`server/sched.go:341-352`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L341-L352), [`docs/faq.mdx:381`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/docs/faq.mdx#L381), [`docs/faq.mdx:385`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/docs/faq.mdx#L385)
- **Seen by:** reading. Nobody ran it, because it needs two GPUs.
- **Question:** is the total the wanted meaning, and is the note about Radeon still true?
- **Answer:**

## 4. `ollama rm` frees the memory, and the API call to delete does not

- **What happens:** the command first asks the server to unload the model, and then deletes it. `DELETE /api/delete` only deletes. After it, the model stays in memory until its keep-alive ends, and `ollama stop` cannot find the name any more.
- **Where:** [`cmd/cmd.go:1343-1353`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L1343-L1353), [`server/routes.go:1737-1777`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L1737-L1777), [`cmd/cmd.go:645`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L645)
- **Seen by:** a run. After `DELETE /api/delete`, `ollama ps` still showed the model. `ollama stop` said "couldn't find model", and the model stayed in memory. After `ollama rm` of a second name with the same weights, it was gone.
- **Question:** should the server unload the model itself, so that every client gets the same result?
- **Answer:**

## 5. The wait for free GPU memory can end too early

- **What happens:** after it unloads a model, the scheduler waits until most of its memory is free again. It subtracts two unsigned numbers. When less memory is free than before, for example because another program took some, the result is a very large number and the wait ends at once. The log line just above has a check for this case. The effect is probably small, because the scheduler also keeps its own count of the memory.
- **Where:** [`server/sched.go:1561-1567`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1561-L1567), [`server/sched.go:1536`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1536), [`server/sched.go:1396-1400`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1396-L1400)
- **Seen by:** reading. Nobody ran it, because it needs a GPU.
- **Question:** should the second line have the same check as the first?
- **Answer:**

## 6. `ollama list` and `ollama ps` filter names in different ways

- **What happens:** both commands take the start of a name. `ollama list` ignores capital and small letters. `ollama ps` does not. So `ollama list Gemma` can find a model that `ollama ps Gemma` does not show.
- **Where:** [`cmd/cmd.go:1252`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L1252), [`cmd/cmd.go:1292`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L1292)
- **Seen by:** a run. `ollama list Gem` showed the model `gemma`. `ollama ps Gem` showed nothing, and `ollama ps gem` showed it.
- **Question:** should `ps` ignore them too?
- **Answer:**

## 7. `ollama cp` of a name that does not exist can say "success"

- **What happens:** `ollama cp nobody nobody` says "copied 'nobody' to 'nobody'", and there is no such model. The server compares the two names before it looks for the first one. `ollama cp nobody other` gives the right error. Nothing is changed on the disk, so the effect is small.
- **Where:** [`server/images.go:929-931`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L929-L931)
- **Seen by:** a run.
- **Question:** should the server look for the first name before it compares the two?
- **Answer:**

## 8. `ollama stop` does nothing while the model is loading, and gives no error

- **What happens:** the command ends well, but the model goes on loading, answers, and stays in memory for its keep-alive time. The scheduler looks for the model only among the loaded ones, and a model gets into that list when its loading is over.
- **Where:** [`server/sched.go:1805-1820`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1805-L1820), [`server/sched.go:802`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L802)
- **Seen by:** a run. One second after the stop the model was still loading. After its answer, `ollama ps` showed it with 4 minutes left.
- **Question:** should `stop` end the loading, or tell the user that it did not stop anything?
- **Answer:**

## 9. A copy over an existing name leaves the old files on the disk

- **What happens:** when `ollama create` or `ollama pull` replaces a name, the old layers that nobody uses go away at once. `ollama cp` over an existing name leaves them. The clean-up at a later start of the server removes them, when they are older than one hour. For large weights this can be many gigabytes until then.
- **Where:** [`server/images.go:921-944`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L921-L944), [`server/create.go:324-325`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L324-L325), [`server/images.go:1339`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1339)
- **Seen by:** a run. After `ollama cp a b`, all four old files of `b` were still there.
- **Question:** should a copy remove them too?
- **Answer:**
