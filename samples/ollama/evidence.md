# Evidence for Ollama

This file covers the part in `product.package`: the model store, the loaded models, and a chat on this computer.
One line for each fact: the fact, the place, and the words that stand there. The facts come
from reading. The last section but one says what a run showed.

## Ways in

The server has 41 routes. 22 of them are in the package, or are another form of a flow in it.
The command line has 18 commands, and a menu when no command is given. 11 commands are in the package.

- Pull: route and command | [`server/routes.go:2460`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2460) | `r.POST("/api/pull", s.PullHandler)`
- Push: route and command | [`server/routes.go:2461`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2461) | `r.POST("/api/push", s.PushHandler)`
- List: two methods on one path, and once more in the OpenAI form | [`server/routes.go:2463`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2463) | `r.GET("/api/tags", s.ListHandler)`
- Show: route and command, and once more in the OpenAI form | [`server/routes.go:2464`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2464) | `r.POST("/api/show", s.ShowHandler)`
- Remove: route and command | [`server/routes.go:2465`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2465) | `r.DELETE("/api/delete", s.DeleteHandler)`
- Create: route and command | [`server/routes.go:2476`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2476) | `r.POST("/api/create", s.CreateHandler)`
- Give a file to the store before a create: two routes | [`server/routes.go:2477-2478`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2477-L2478) | `r.HEAD("/api/blobs/:digest", s.HeadBlobHandler)`
- Copy: route and command | [`server/routes.go:2479`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2479) | `r.POST("/api/copy", s.CopyHandler)`
- What is loaded: route and command | [`server/routes.go:2485`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2485) | `r.GET("/api/ps", s.PsHandler)`
- Generate, chat and two embedding routes load a model and use it | [`server/routes.go:2486-2489`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2486-L2489) | `r.POST("/api/embed", s.EmbedHandler)`
- The OpenAI and Anthropic forms end in the same handlers as chat and generate | [`server/routes.go:2495-2508`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2495-L2508) | `middleware.ChatMiddleware(lookupThinking), s.ChatHandler)...)`
- The list of commands | [`cmd/cmd.go:2873-2892`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2873-L2892) | `rootCmd.AddCommand(`
- No command: a menu | [`cmd/cmd.go:2608-2625`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2608-L2625) | `runInteractiveTUI(cmd)`
- By itself: the timer of a loaded model | [`server/sched.go:456`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L456) | `runner.expireTimer = time.AfterFunc(runner.sessionDuration, func() {`
- By itself: the clean-up when the server starts | [`server/routes.go:2553`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2553) | `if err := PruneLayers(); err != nil {`

## Things

- A layer has a type, a hash and a size | [`manifest/layer.go:12-19`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/layer.go#L12-L19) | `Digest string `json:"digest"``
- The file name of a layer is the hash of its content | [`manifest/layer.go:62`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/layer.go#L62) | `digest := fmt.Sprintf("sha256:%x", sha256sum.Sum(nil))`
- A manifest lists the layers | [`manifest/manifest.go:43-50`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L43-L50) | `Layers []Layer `json:"layers"``
- A name is a link to a manifest that is itself stored under its hash | [`manifest/manifest.go:1276`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L1276) | `if err := os.Symlink(rel, tempName); err == nil {`
- Host, namespace and tag of a name have defaults | [`types/model/name.go:52-58`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/types/model/name.go#L52-L58) | `Host: defaultHost,`
- Names are compared without capital and small letters | [`types/model/name.go:309-314`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/types/model/name.go#L309-L314) | `strings.EqualFold(n.Host, o.Host)`
- The system message of a model is a layer of its own | [`manifest/layer.go:31`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/layer.go#L31) | `MediaTypeImageSystem = "application/vnd.ollama.image.system"`
- Two formats of weights | [`manifest/manifest.go:39-40`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L39-L40) | `FormatSafetensors = "safetensors"`
- A loaded model lives only in the memory of the server | [`server/sched.go:75`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L75) | `loaded map[string]*runnerRef`
- The number of requests that use it | [`server/sched.go:1410`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1410) | `refCount uint // prevent unloading if > 0`
- Loading or ready | [`server/sched.go:1414`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1414) | `loading bool // True only during initial load, then false forever`
- The key of a loaded model is the path of the weights file | [`server/sched.go:154`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L154) | `return m.ModelPath`
- For a safetensors model the key is the hash of the manifest | [`server/sched.go:157`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L157) | `return "manifest:" + m.ManifestDigest`

## Actors and access

- The command line calls the HTTP API | [`cmd/cmd.go:1239`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L1239) | `client, err := api.ClientFromEnvironment()`
- Create of a safetensors model writes to the store itself when the server is local | [`cmd/cmd.go:293`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L293) | `if !envconfig.CreateRemote() && isLocalhost() {`
- The server listens on this computer by default | [`envconfig/config.go:336`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L336) | `IP Address for the ollama server (default 127.0.0.1:11434)`
- An account at ollama.com is asked for only by features that use it | [`server/routes.go:3273`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3273) | `"error": "unauthorized", "signin_url": sURL`

## Flows

- Pull remembers which layers the name had before | [`server/images.go:1204`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1204) | `existingDigests, err := manifest.ReferencedBlobDigestsForName(n)`
- Pull checks the smallest version of Ollama before it downloads layers | [`server/images.go:1257`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1257) | `if err := checkModelRequires(ctx, n, mf, regOpts); err != nil {`
- Pull skips a layer that is on the disk | [`server/download.go:533`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L533) | `return true, nil`
- At most 16 parts of one layer come at the same time | [`server/download.go:278`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L278) | `g.SetLimit(numDownloadParts)`
- Parts from an earlier try are read again | [`server/download.go:132`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L132) | `partFilePaths, err := filepath.Glob(b.Name + "-partial-*")`
- Two pulls of one layer share one download | [`server/download.go:536`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L536) | `blobDownloadManager.LoadOrStore(opts.digest,`
- The download stops when the last one who waits leaves | [`server/download.go:475`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/download.go#L475) | `if b.references.Add(-1) == 0 && b.CancelFunc != nil {`
- The hash of each new layer is checked | [`server/images.go:1306`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1306) | `if err := verifyBlob(layer.Digest); err != nil {`
- The name is written after all layers are there | [`server/images.go:1328`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1328) | `manifest.WriteManifestData(n, manifestData)`
- Pull removes old layers that nobody uses | [`server/images.go:1339`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1339) | `manifest.RemoveUnreferencedBlobs(candidateBlobDigests(deleteMap)...)`
- Create needs a base model or files | [`server/create.go:279`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L279) | `errNeitherFromOrFiles.Error()`
- Create puts the settings into small layers | [`server/create.go:915`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L915) | `create.ApplyModelfileLayers(layers, create.ModelfileLayerOptions{`
- Create does not change the precision of a GGUF model | [`server/create.go:841`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L841) | `create-time quantization is only supported for safetensors imports`
- Copy writes the manifest under a new name | [`server/images.go:943`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L943) | `return warning, manifest.WriteManifestData(dst, data)`
- Remove deletes the name first, and then the layers that no other name uses | [`manifest/manifest.go:270-274`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L270-L274) | `return RemoveUnreferencedBlobs(candidates...)`
- Create over a name that is there removes the old layers that nobody uses | [`server/create.go:325`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L325) | `manifest.RemoveUnreferencedBlobs(oldManifestDigests...)`
- Create uses a layer again and gives it a new time | [`manifest/layer.go:163`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/layer.go#L163) | `return os.Chtimes(path, now, now)`
- Create from a model that is not on the disk pulls it first | [`server/model.go:32`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/model.go#L32) | `PullModel(ctx, name.String(), "", &registryOptions{}, fn)`
- `ollama rm` first unloads the model | [`cmd/cmd.go:1344`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L1344) | `if err := loadOrUnloadModel(cmd, &runOptions{`
- Clean-up leaves files younger than one hour | [`server/images.go:42`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L42) | `layerPruneGracePeriod = time.Hour`
- Chat answers with "not found" for a name that is not there | [`server/routes.go:3167`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3167) | `fmt.Sprintf("model '%s' not found", req.Model)`
- A usable loaded model is taken at once | [`server/sched.go:253-254`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L253-L254) | `req.useLoadedRunner(runner, s.finishedReqCh)`
- Else the request waits in a queue, or is refused when it is full | [`server/sched.go:259`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L259) | `req.errCh <- ErrMaxQueue`
- One model is loaded at a time | [`server/sched.go:295`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L295) | `// Block other requests until we get this pending request running`
- By default 3 models for each GPU | [`server/sched.go:349`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L349) | `maxRunners = uint(defaultModelsPerGPU * max(len(gpus), 1))`
- A new GGUF model beside others may need 80% of the free GPU memory, else another one leaves | [`server/sched.go:614`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L614) | `if predictedForLoad > freeMemory*80/100 {`
- The shortest keep-alive leaves first | [`server/sched.go:1652-1653`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1652-L1653) | `return d1 < d2`
- An idle model leaves before a busy one | [`server/sched.go:1772`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1772) | `if rc == 0 {`
- The keep-alive of a request replaces the one of the loaded model | [`server/sched.go:552`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L552) | `runner.sessionDuration = pending.sessionDuration.Duration`
- Stop is an empty request with keep-alive zero | [`cmd/cmd.go:692`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L692) | `KeepAlive: &api.Duration{Duration: 0},`
- The server sees that request as "unload" | [`server/routes.go:489`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L489) | `DoneReason: "unload",`
- Stop sets the keep-alive to zero, and unloads at once only when nobody uses the model | [`server/sched.go:1828-1829`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1828-L1829) | `runner.sessionDuration = 0`
- A model is in the list of loaded models only after its loading | [`server/sched.go:802`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L802) | `s.loaded[runner.modelKey] = runner`
- When the server stops, all models leave the memory | [`server/routes.go:2613`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2613) | `sched.unloadAllRunners()`
- A busy model is unloaded only after its last request | [`server/sched.go:478`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L478) | `if runner.refCount > 0 {`
- The client sends all messages each time | [`cmd/cmd.go:2121`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2121) | `Messages: opts.Messages,`
- Old messages are left out when the context is full, and system messages stay | [`server/routes.go:3724`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3724) | `return append(slices.Clone(system), req.Messages[currMsgIdx:]...), nil`

## Outside

- The registry: manifests and layers | [`server/images.go:1662`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/images.go#L1662) | `JoinPath("v2", n.DisplayNamespaceModel(), "manifests", n.Tag)`
- The default registry | [`manifest/paths.go:25`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/paths.go#L25) | `defaultPublicHost = "registry.ollama.ai"`
- llama-server: a separate program for GGUF models, called over HTTP | [`llm/llama_server.go:571`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/llm/llama_server.go#L571) | `cmd = exec.Command(exe, params...)`
- The MLX runner: the same program, started as a second process | [`mlxrunner/client.go:509`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/mlxrunner/client.go#L509) | `exec.Command(exe, "runner", "--model", c.modelName,`
- Models that run on another host: the chat is sent there | [`server/routes.go:3262`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L3262) | `err = client.Chat(c.Request.Context(), &req, fn)`

## Secrets and settings

- A key pair for ollama.com is made at the first start | [`cmd/cmd.go:2367`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/cmd/cmd.go#L2367) | `filepath.Join(home, ".ollama", "id_ed25519")`
- The folder of the models | [`envconfig/config.go:123`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L123) | `return filepath.Join(home, ".ollama", "models")`
- Keep-alive is 5 minutes by default | [`envconfig/config.go:130`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L130) | `keepAlive = 5 * time.Minute`
- A negative keep-alive means: for ever | [`envconfig/config.go:139-140`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L139-L140) | `return time.Duration(math.MaxInt64)`
- 512 requests can wait | [`envconfig/config.go:289`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/envconfig/config.go#L289) | `MaxQueue = Uint("OLLAMA_MAX_QUEUE", 512)`
- The default context depends on the memory of the GPUs | [`server/routes.go:2642-2643`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L2642-L2643) | `s.defaultNumCtx = 262144`

## Nearly exact

- `in-use` is not stored. The server reads all manifests to know it | [`manifest/manifest.go:609`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L609) | `inUse, err := retainedBlobDigestsLocked()`
- `only-user` is not stored either. It is the name that alone uses a layer. The package needs it to say which layers go away with a name | [`manifest/manifest.go:274`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/manifest/manifest.go#L274) | `return RemoveUnreferencedBlobs(candidates...)`
- `pull-model-again` and `create-model-again`: an old layer that the new version has too stays. The package cannot say "the layers of the old version that the new one does not have". So the package is wrong for that layer, for example after a new create with the same system message: it says that the layer goes away | [`server/create.go:166`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/create.go#L166) | `oldManifestDigests, _ := manifest.ReferencedBlobDigestsForName(name)`
- `remove-model` shows the command `ollama rm`. A call to the API removes the name and leaves the loaded model in memory | [`server/routes.go:1737`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/routes.go#L1737) | `DeleteHandler`
- `make-room` is one model that leaves. The product does it again until the new model fits. The package does not say which idle model it takes | [`server/sched.go:389`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L389) | `runnerToExpire = s.findRunnerToUnload()`
- When no model is idle, the product waits for a busy one | [`server/sched.go:1779`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1779) | `return runnerList[0]`
- `load-model` and `chat` are one request; the request that loads also gets its answer | [`server/sched.go:819`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L819) | `runner.refCount++`
- When a name got a new version, and the old version is still in memory, `ollama rm` and `ollama stop` unload the old one, because the scheduler then looks for the name. The package only says that the model with the same weights goes | [`server/sched.go:1811-1816`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1811-L1816) | `} else if model != nil && model.Name != "" {`
- `unload-at` is set when the last request ends. The package sets it at each end, because it cannot say "only at the last one" | [`server/sched.go:446`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L446) | `if runner.refCount <= 0 {`
- A loaded model is also replaced when its options change | [`server/sched.go:1505`](https://github.com/ollama/ollama/blob/09eb4b80afb0ea8b8cb321362421c0c16d0451f9/server/sched.go#L1505) | `return "runner options changed"`

## Compared with the running product

A program made three runs of 2,000 random steps in a closed network, against the real Ollama server and the real command
`ollama`. In the run that we counted, 850 steps could be asked. The others did not fit the state of the store, such as "stop" when no
model was loaded. After each step the program compared the change of the store, or the answer, with the package.

It found no change and no answer that the package does not allow, and no fault in the five statements. Two cases that the package
cannot say were left out of these runs: a new create with the same system message, and a second request to a model that is busy.
A later run with other random choices found a third one: `ollama rm` for a name whose old version is still in memory. It is under
"Nearly exact" too. Without these three, four more runs of 1,000 steps found nothing. The runs also corrected the package, which had 15 flows from
reading alone and has 21 now.

**Compared:** the names, manifests and layers on the disk, all flows of the store, and how the scheduler loads, keeps, stops
and unloads models. A program of ours stood in the place of llama-server and of the registry, and the model files had no
real weights.

**Not compared, because it needs a real model or a GPU:** the text of an answer, the size of a model in memory, making room
because the memory is full (we tried only the limit on the number of models), the shortening of a long chat, the MLX runner and
safetensors models.

**Not compared for other reasons:** embeddings, the OpenAI and Anthropic forms, several GPUs, and Windows and macOS.

## Left out

- Routes: account and usage (5), cloud status (1), web search and web fetch (2), recommendations (1), Codex proxy (1), audio (3), decisions (1), making a long conversation shorter (1), health and version (4). Not all are read.
- Commands: `signin`, `login`, `signout`, `logout`, `launch`, `runner` and `gpu-discover`.
- The desktop app in `app/`, the agent and its tasks in `agent/` and `cmd/task_*.go`, and the add-ons in `cmd/launch/`: not read.
- The mathematics in `mlx/` and `mlxrunner/`, the text renderers and parsers in `model/`, and the MLX conversation cache on the disk: not read.
- llama.cpp, MLX and the registry are other products. This repo shows only what Ollama asks from them.
- Manifest lists (one name, one variant for each kind of runner) are in the documents and not in the package.
