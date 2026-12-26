"""The adapter for Ollama. How to ask for each step, and how to read the store. It judges nothing.
It reads one JSON message for each line, and answers with one line. The messages are in verify/README.md.
A user asks with the command `ollama`, and an app with the HTTP API. This program also plays the registry, on port 80."""
import datetime, glob, hashlib, http.client, http.server, json, os, random, re, signal, struct, subprocess, sys, threading, time
ROOT, SIMPLE = "/data/models", os.environ.get("SIMPLE") == "1"   # SIMPLE: without the three cases that the package does not say, see README.md
MAX, DEFAULT_KEEP = 2, 300
NAMES = ["gemma", "Llama:8b", "qwen:4b", "team/mistral", "phi", "team/notes:v2", "tiny", "granite:v1", "Yi"]
ENV = {**os.environ, "HOME": "/tmp", "OLLAMA_HOST": "127.0.0.1:11434"}

# -- The API, the command, and the files ------------------------------------------------------------------
def call(method, path, body=None, port=11434, timeout=20):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=timeout)
    try:
        c.request(method, path, body if isinstance(body, bytes) or body is None else json.dumps(body)); r = c.getresponse(); t = r.read()
        try: return r.status, json.loads(t or b"{}")
        except ValueError: return r.status, {"error": t.decode(errors="replace")[:200]}
    finally: c.close()

def command(*args):
    r = subprocess.run(["ollama", *args], env=ENV, capture_output=True, text=True, timeout=30, stdin=subprocess.DEVNULL)
    said = re.sub(r"\x1b\[[0-9;?]*[a-zA-Z]", "", r.stderr).strip().splitlines()
    return r.returncode == 0, r.stdout, said[-1] if said else ""

def until(true, seconds=5):
    end = time.time() + seconds
    while time.time() < end:
        got = true()
        if got: return got
        time.sleep(.01)

def sha(data): return "sha256:" + hashlib.sha256(data).hexdigest()
def blob(digest): return f"{ROOT}/blobs/{digest.replace(':', '-')}"
def same(a, b): return full(a).lower() == full(b).lower()
def full(name): return name if ":" in name else name + ":latest"
def short(name): return name[:-7] if name.endswith(":latest") else name

def gguf(seed, extra=()):
    """A very small file with weights: one tensor of 32 numbers. It is no real model."""
    text = lambda t: struct.pack("<Q", len(t.encode())) + t.encode()
    arch = "test" + hashlib.sha256(str(seed).encode()).hexdigest()[:8]
    if extra: arch = "llama"
    kv = [("general.architecture", 8, text(arch)), (arch + ".context_length", 4, struct.pack("<I", 8192)), (arch + ".block_count", 4, struct.pack("<I", 1)),
          (arch + ".embedding_length", 4, struct.pack("<I", 32)), ("tokenizer.chat_template", 8, text("{{ messages }}")), ("general.name", 8, text(str(seed))), *extra]
    head = b"GGUF" + struct.pack("<IQQ", 3, 1, len(kv)) + b"".join(text(k) + struct.pack("<I", t) + v for k, t, v in kv)
    head += text("token_embd.weight") + struct.pack("<IQIQ", 1, 32, 0, 0)
    return head + b"\0" * (-len(head) % 32) + random.Random(str(seed)).randbytes(128)

# -- The registry -----------------------------------------------------------------------------------------
shelf, manifests, gets, slow = {}, {}, [], {}     # slow: digest -> how many bytes come before the registry waits
class Registry(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *x): pass
    def reply(self, status, body=b"", **headers):
        self.send_response(status)
        for k, v in headers.items(): self.send_header(k.replace("_", "-"), v)
        if "Content_Length" not in headers: self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD": self.wfile.write(body)
    def do_GET(self):
        path = self.path.split("?")[0]; last = path.split("/")[-1]
        if "/manifests/" in path:
            data = manifests.get(path.split("/v2/")[1].lower()); return self.reply(200, data) if data else self.reply(404)
        if last not in shelf: return self.reply(404)
        data = shelf[last]
        if self.server.server_port == 80:   # the file itself comes from another address, as in the real registry
            if self.command == "HEAD": return self.reply(200, Content_Length=str(len(data)))
            return self.reply(307, Location=f"http://registry.ollama.ai:81/{last}")
        first = int((re.match(r"bytes=(\d+)-", self.headers.get("Range") or "") or [0, 0])[1]); gets.append((last, first)); data = data[first:]
        self.send_response(206); self.send_header("Content-Length", str(len(data))); self.end_headers()
        if last in slow: self.wfile.write(data[:slow[last]]); self.wfile.flush(); time.sleep(3); self.close_connection = True; return
        self.wfile.write(data)
    do_HEAD = do_GET
    def body(self):
        if "chunked" not in (self.headers.get("Transfer-Encoding") or ""): return self.rfile.read(int(self.headers.get("Content-Length") or 0))
        out = b""
        while (n := int(self.rfile.readline(), 16)): out += self.rfile.read(n); self.rfile.readline()
        self.rfile.readline(); return out
    def do_POST(self): self.body(); self.reply(202, Location=f"http://registry.ollama.ai/upload/{time.time_ns()}")
    def do_PATCH(self): shelf["part"] = self.body(); self.reply(202, Location="http://registry.ollama.ai" + self.path)
    def do_PUT(self):
        data = self.body()
        if "/manifests/" in self.path: manifests[self.path.split("/v2/")[1].lower()] = data
        elif "part" in shelf: d = shelf.pop("part"); shelf[sha(d)] = d
        self.reply(201)

def publish(name, files, missing=False):
    """Puts a model on the registry. With missing, one of its files is not there."""
    layers = []
    for kind, data in files:
        shelf[sha(data)] = data; layers.append({"mediaType": f"application/vnd.ollama.image.{kind}", "digest": sha(data), "size": len(data)})
    config = layers.pop() | {"mediaType": "application/vnd.docker.container.image.v1+json"}
    if missing: layers.append({"mediaType": "application/vnd.ollama.image.license", "digest": sha(b"never " + name.encode()), "size": 9})
    base, tag = full(name).split(":")
    manifests[f"{base if '/' in base else 'library/' + base}/manifests/{tag}".lower()] = json.dumps({"schemaVersion": 2, "mediaType": "application/vnd.docker.distribution.manifest.v2+json", "config": config, "layers": layers}).encode()

count = 0
def fresh():
    global count; count += 1; return count
def upstream():
    n = fresh(); return [("model", gguf(f"up {n}")), ("system", f"From the registry {n}".encode()), ("config", json.dumps({"model_format": "gguf", "model_family": f"up{n}"}).encode())]

# -- The store --------------------------------------------------------------------------------------------
under = {}      # the name that a loaded model was loaded with
known, ended, idle_once, keep, held, stopped = {}, {}, set(), {}, {}, set()    # known: the digest of a manifest -> its weights. The others: by loaded model

def runners():
    out = {}
    for f in glob.glob("/data/runners/*"):
        pid = os.path.basename(f)
        try: st, r = call("GET", "/_state", port=int(open(f).read() or 0), timeout=2)
        except (OSError, ValueError, http.client.HTTPException): r = {}
        if r.get("pid") == int(pid): out["p" + pid] = r | {"port": int(open(f).read())}
    return out

def shown():
    try: return {known.get(m["digest"].split(":")[-1]): m for m in call("GET", "/api/ps")[1].get("models") or []}
    except (OSError, http.client.HTTPException): return {}
def when(text): return datetime.datetime.fromisoformat(re.sub(r"(\.\d{6})\d*", r"\1", text)).timestamp()

def snapshot():
    layers, models = {}, {}
    for f in glob.glob(ROOT + "/blobs/sha256-*"):
        d = os.path.basename(f).replace("-", ":")
        if re.fullmatch(r"sha256:[0-9a-f]{64}", d): s = os.stat(f); layers[d] = {"digest": d, "size": s.st_size, "written-at": int(s.st_mtime), "in-use": "no", "only-user": None}
    for tree in "manifests-v2", "manifests":     # the second one is for older versions, and the product still reads it
        for f in glob.glob(f"{ROOT}/{tree}/*/*/*/*"):
            space, model, tag = f.split("/")[-3:]; name = short((space + "/" if space != "library" else "") + model + ":" + tag)
            if name in models or not os.path.exists(f): continue
            data = open(f, "rb").read(); m = json.loads(data); own = sha(data); parts = {x["mediaType"].split(".")[-1]: x["digest"] for x in m["layers"][::-1]}
            weights = parts.get("model"); known[own[7:]] = weights
            text = open(blob(parts["system"])).read() if "system" in parts and os.path.exists(blob(parts["system"])) else None
            models[name] = {"name": name, "weights": weights, "format": m.get("format") or "gguf", "system-message": text,
                            "layers": sorted({x["digest"] for x in m["layers"] + [m["config"]]} | ({own} if tree == "manifests-v2" else set()))}
    for d, l in layers.items():
        users = [n for n, m in models.items() if d in m["layers"]]
        l["in-use"] = "yes" if users else "no"; l["only-user"] = users[0] if len(users) == 1 else None
    loaded, ps = {}, shown()
    for pid, r in runners().items():
        weights = os.path.basename(r["model"]).replace("-", ":"); row = ps.get(weights); at = when(row["expires_at"]) if row else None
        # The API does not show the keep-alive. When the model is idle it follows from the time to unload. Until then it is what was asked.
        if row and pid in idle_once and not r["busy"] and pid not in stopped: keep[pid] = round(at - ended[pid])
        loaded[pid] = {"weights": weights, "context-length": r["context"], "keep-alive": keep.get(pid, DEFAULT_KEEP), "busy": len(r["busy"]),
                       "unload-at": int(at) if row and (pid in idle_once or pid in stopped) else None, "state": "loading" if r["loading"] else "ready"}
    return {"layer": layers, "model": models, "loaded-model": loaded}

# -- Requests to a model ----------------------------------------------------------------------------------
class Chat:
    """A request that stays open until the runner may answer."""
    def __init__(self, name, text, alive=None):
        self.body = {"model": name, "messages": [{"role": "user", "content": text}], **({} if alive is None else {"keep_alive": alive})}
        self.result, self.c = None, http.client.HTTPConnection("127.0.0.1", 11434, timeout=60)
        self.t = threading.Thread(target=self.run, daemon=True); self.t.start()
    def run(self):
        try:
            self.c.request("POST", "/api/chat", json.dumps(self.body)); r = self.c.getresponse(); lines = [json.loads(l) for l in r.read().splitlines() if l]
            self.result = (r.status, {"error": next((l["error"] for l in lines if "error" in l), ""), "text": "".join(l.get("message", {}).get("content", "") for l in lines), "done": bool(lines) and bool(lines[-1].get("done"))})
        except Exception as e: self.result = (0, {"error": type(e).__name__})
    def cancel(self):
        try: self.c.sock.shutdown(2)
        except (OSError, AttributeError): pass
        self.t.join(5)

def hold(what, on):
    f = "/data/hold-" + what
    if on: open(f, "w").close()
    elif os.path.exists(f): os.remove(f)

def ask(pid, name, text, alive=None):
    """One more request for a model that is in memory."""
    r = runners()[pid]; chat = Chat(name, text, alive)
    if not until(lambda: chat.result or len(runners().get(pid, {"busy": []})["busy"]) > len(r["busy"]), .5 if r["loading"] else 3): chat.cancel(); return 0, {"error": "no answer yet"}
    if chat.result: return chat.result
    held.setdefault(pid, []).append(chat); stopped.discard(pid)
    if alive is not None: keep[pid] = alive
    return 200, {}

def finish(pid):
    chat = held[pid].pop(0); r = runners()[pid]; old = shown().get(os.path.basename(r["model"]).replace("-", ":"), {}).get("expires_at")
    try: call("POST", "/_release", {"key": sorted(r["busy"], key=int)[0]}, port=r["port"])
    except (OSError, http.client.HTTPException): pass     # after a stop, the runner can be gone before it says yes
    chat.t.join(10); ended[pid] = time.time()
    if len(r["busy"]) == 1:
        until(lambda: pid not in (now := runners()) or shown().get(os.path.basename(r["model"]).replace("-", ":"), {}).get("expires_at") not in (old, None), 3); idle_once.add(pid)
        if keep.get(pid) == 0: until(lambda: pid not in runners(), 3)
    return chat.result or (0, {"error": "no end"})

def load(name, text, alive=None):
    """Asks for a model that is not in memory, and waits until its process says that it loads."""
    before = runners(); wait = any(r["loading"] for r in before.values()); hold("load", True); chat = Chat(name, text, alive)     # wait: another one loads
    new = until(lambda: chat.result or set(runners()) - set(before), .5 if wait else 4)
    if chat.result or not new: chat.cancel(); hold("load", wait); return chat.result or (0, {"error": "no answer yet"})
    pid = new.pop(); under[pid] = name; held[pid] = [chat]; keep[pid] = DEFAULT_KEEP if alive is None else alive; return 200, {}
def loaded(pid):
    n = len(held.get(pid) or []); hold("load", False); until(lambda: len(runners().get(pid, {"busy": []})["busy"]) >= n, 5); return 200, {}

def server(up=False):
    try: return call("GET", "/api/version", timeout=2)[0] == 200
    except (OSError, http.client.HTTPException): return False
def restart():
    hold("load", False); pid = int(open("/data/pid").read()); os.kill(pid, signal.SIGTERM)
    until(lambda: open("/data/pid").read().strip() not in ("", str(pid)) and server(), 10); held.clear(); return 200, {}

# -- The steps --------------------------------------------------------------------------------------------
drafts = []
def create(name, base=None, system=None):
    data = None if base else (drafts.pop() if drafts else gguf(f"file {fresh()}")); path = "/tmp/weights.gguf"
    if data: open(path, "wb").write(data)
    open("/tmp/Modelfile", "w").write(f"FROM {base or path}\n" + (f'SYSTEM """{system}"""\n' if system is not None else ""))
    ok, out, said = command("create", name, "-f", "/tmp/Modelfile"); return ok, said
pending = []
def pull(name):
    publish(name, pending.pop() if pending else upstream()); ok, out, said = command("pull", "--insecure", name); return ok, said

SKIP = None
def do(flow, step, who, a, b, s):
    """Asks the build for one step. Gives if it said yes, the reply, and what the reply gave of the store. SKIP: this request cannot be asked."""
    models, layers, memory = s["model"], s["layer"], s["loaded-model"]; name = a.get("name")
    there = lambda n: next((m for m in models if same(m, n)), None)
    pid = b.get("loaded-model"); r = memory.get(pid); http_ = lambda x: (x[0] == 200, f"{x[0]} {x[1].get('error', '')}", [])
    # A request has one name. It cannot ask for one model and pick another one.
    if name and "model" in b and there(name) and there(name) != b["model"]: return SKIP
    if step == "download":
        files = upstream(); pending.append(files); half = f"half{fresh()}"; publish(half, files, missing=True); ok, out, said = command("pull", "--insecure", half)
        return True, "stopped before the end: " + said, []
    if flow == "pull-model": return SKIP if there(name) else (*pull(name), [])
    if flow == "pull-model-again":
        if there(name): return *pull(name), []
        for k in [k for k in manifests if k.endswith("/manifests/".join(full(name).lower().split(":")))]: del manifests[k]     # not on the registry
        return *command("pull", "--insecure", name)[::2], []
    if step == "add-weights":
        data = gguf(f"file {fresh()}"); drafts.append(data); st, x = call("POST", "/api/blobs/" + sha(data), data); return st in (200, 201), str(st), []
    if flow == "create-model": return SKIP if there(name) else (*create(name, system=a["system-message"]), [])
    if flow == "create-model-again":
        if not there(name) or SIMPLE and a["system-message"] == models[there(name)]["system-message"]: return SKIP
        return *create(name, system=a["system-message"]), []
    if flow == "create-from-model": return SKIP if there(name) else (*create(name, a["from"], a["system-message"]), [])
    if flow in ("copy-model", "copy-over-a-model"):
        if "over" in flow and "model" not in b or there(a["to"]) != (b["model"] if "over" in flow else None): return SKIP
        ok, out, said = command("cp", a["from"], a["to"]); return ok, said, []
    if flow == "list-models":
        ok, out, said = command("list"); rows = [l.split()[0] for l in out.splitlines()[1:] if l.strip()]; return ok, said, [("model", short(n), {"name": short(n)}) for n in rows]
    if flow == "show-model":
        ok, out, said = command("show", "--system", name := b.get("model", "nobody"))
        if not ok: return ok, said, []
        w = re.search(r"^FROM .*/sha256-([0-9a-f]{64})", command("show", "--modelfile", name)[1], re.M)
        return ok, said, [("model", name, {"system-message": out.rstrip("\n") or None, "weights": w and "sha256:" + w[1]})]
    if flow == "push-model":    # the command wants a sign-in for the usual registry, so this goes to the API
        at = full(name).split(":"); key = f"{at[0] if '/' in at[0] else 'library/' + at[0]}/manifests/{at[1]}".lower(); manifests.pop(key, None)
        st, x = call("POST", "/api/push", {"model": name, "insecure": True, "stream": False}); m = json.loads(manifests.get(key, b"{}")); sent = [x["digest"] for x in m.get("layers", []) + ([m["config"]] if m else [])]
        ok = st == 200 and bool(m) and all(d in shelf for d in sent); return ok, f"{st} {x.get('error', '')}", []
    # The name got a new version, and its old version is still in memory: the product then unloads the old one, by its name.
    if flow == "remove-model" and SIMPLE and there(name) and not any(r["weights"] == models[there(name)]["weights"] for r in memory.values()) and any(same(under.get(p, ""), name) for p in memory): return SKIP
    if flow == "remove-model": ok, out, said = command("rm", name); until(lambda: not any(p for p, r in runners().items() if there(name) and r["model"] == blob(models[there(name)]["weights"]) and not r["busy"]), 3); mark(models.get(there(name)), memory); return ok, said, []
    if flow == "start-server": return SKIP if memory else http_(restart())     # it stops first, and that is another flow
    if flow == "stop-server": return SKIP if any(l["in-use"] == "no" and l["written-at"] < time.time() - 3500 for l in layers.values()) else http_(restart())
    if step == "start":
        m = b.get("model")
        if m and any(r["weights"] == models[m]["weights"] for r in memory.values()) or len(memory) >= MAX: return SKIP    # this request is another flow
        return http_(load(m or "nobody", a["messages"], a["keep-alive"]))
    if step == "wait-until-ready": return SKIP if r is None else http_(loaded(pid))
    if flow == "make-room":     # the build chooses which one leaves, so it is asked only when there is one choice
        idle = [p for p, r in memory.items() if not r["busy"]]; other = [m for m in models if not any(r["weights"] == models[m]["weights"] for r in memory.values())]
        if len(memory) < MAX or idle != [pid] or not other or any(r["state"] == "loading" for r in memory.values()): return SKIP
        return http_(room(other[0], pid))
    if step == "take-the-model":
        if r is None or r["weights"] != models[b["model"]]["weights"] or SIMPLE and r["busy"]: return SKIP
        return http_(ask(pid, b["model"], a["messages"], a.get("keep-alive")))
    if step == "answer":
        if r is None or not held.get(pid) or keep.get(pid) == 0: return SKIP       # after a stop it leaves at once: see "the last answer of a stopped model"
        st, x = finish(pid); return st == 200 and x["done"], f"{st} {x['error']}", []
    if flow in ("stop-model", "stop-busy-model"):
        m = b.get("model")
        if not m or r is None or r["weights"] != models[m]["weights"] or bool(r["busy"]) != ("busy" in flow): return SKIP
        ok, out, said = command("stop", m)
        if ok and not r["busy"] and r["state"] == "ready": until(lambda: pid not in runners(), 3)
        if ok: mark(models[m], memory)
        return ok, said, []
    if flow == "see-loaded-models":
        ok, out, said = command("ps"); ids = {known[d][7:] if d in known and known[d] else None: d[:12] for d in known}; got = []
        for line in out.splitlines()[1:]:
            c = re.split(r"\s{2,}", line.strip()); w = next((known[d] for d in known if d.startswith(c[1])), None)
            got += [("loaded-model", p, {"context-length": int(c[4])}) for p, r in memory.items() if r["weights"] == w]
        return ok, said, got
    if flow == "unload-idle-model":     # the picked one gets a keep-alive of one second, with an empty request
        m = r and next((m for m in models if models[m]["weights"] == r["weights"]), None)
        if not m or r["busy"] or r["state"] == "loading": return SKIP
        call("POST", "/api/generate", {"model": m, "keep_alive": 1}); until(lambda: pid not in runners(), 5); return True, "", []

def mark(m, memory):
    for p, r in memory.items():
        if m and r["weights"] == m["weights"] and r["busy"]: keep[p] = 0; stopped.add(p)
def processes():
    """The runner processes, also one that does not answer yet."""
    out = set()
    for f in glob.glob("/proc/[0-9]*/cmdline"):
        try:
            if b"llama-server" in open(f, "rb").read(): out.add(f)
        except OSError: pass
    return out
def room(name, pid=None):
    """Asks for one more model, waits until one left and the new process is there, and goes away before that one is ready."""
    before, old = set(runners()), processes(); hold("start", True); chat = Chat(name, "one more")
    until(lambda: chat.result or before - set(runners()) and processes() - old, 8); chat.cancel()
    until(lambda: not processes() - old, 5); hold("start", False); return (200, {}) if before - set(runners()) else (0, {"error": "no answer yet"})

def other(name, rng, s):
    """Requests that are possible in Ollama and have no flow of their own in the package."""
    models, memory = s["model"], s["loaded-model"]; pick = lambda x: rng.choice(sorted(x)) if x else None; m = pick(models)
    if name == "the last answer of a stopped model":
        pid = pick([p for p in memory if keep.get(p) == 0 and held.get(p)])
        return SKIP if not pid else (None, {}, *finish(pid), [])
    if name == "one more model when the memory is full":
        new = pick([m for m in models if not any(r["weights"] == models[m]["weights"] for r in memory.values())])
        if not new or len(memory) < MAX or all(r["busy"] for r in memory.values()) or any(r["state"] == "loading" for r in memory.values()): return SKIP
        return "app-1", {}, *room(new), []
    if name == "a name that is not there":
        gone = pick([n for n in NAMES if not any(same(n, m) for m in models)]); do_ = [["show"], ["rm"], ["stop"]][rng.randrange(3)]
        if not gone: return SKIP
        ok, out, said = command(*do_, gone); return None, {"name": gone}, 200 if ok else 400, {"error": said}, []
    if name == "a wrong digest":
        st, x = call("POST", "/api/blobs/" + sha(b"x"), b"y" + str(rng.random()).encode()); return None, {}, st, x, []
    if name == "create with nothing": st, x = call("POST", "/api/create", {"model": pick(NAMES), "stream": False}); return None, {}, st, x, []

def statement(name):
    """Tries a statement of the package. Gives (refuted, why)."""
    restart()
    for m in snapshot()["model"]: command("rm", m)
    create("first", system="one"); snapshot()
    if name == "a-shared-layer-stays":
        command("cp", "first", "second"); command("rm", "first"); m = snapshot()["model"].get("second"); gone = [d for d in (m or {}).get("layers", []) if not os.path.exists(blob(d))]
        st, x = load("second", "are you there?")
        if st == 200: pid = next(iter(runners())); loaded(pid); st, x = finish(pid)
        return m is None or bool(gone) or not x.get("done"), f"the other name: {bool(m)}, lost layers: {len(gone)}, it answers: {bool(x.get('done'))}"
    if name == "a-stopped-pull-goes-on-later":
        big = gguf("big") + random.Random(1).randbytes(2_000_000); files = [("model", big), ("config", b'{"model_format":"gguf"}')]; publish("big", files); d = sha(big); slow[d] = 1_200_000
        p = subprocess.Popen(["ollama", "pull", "--insecure", "big"], env=ENV, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); until(lambda: any(g[0] == d for g in gets), 5); time.sleep(.5); p.send_signal(signal.SIGINT); p.wait(5); time.sleep(.5)
        left = "big" in snapshot()["model"]; slow.clear(); gets.clear(); ok, out, said = command("pull", "--insecure", "big"); second = [f for g, f in gets if g == d]
        return left or not ok or not second or min(second) == 0, f"the name was there after the stop: {left}, the second pull began at byte {second} of {len(big)}, {said if not ok else 'and ended well'}"
    if name == "no-conversation-is-kept":
        load("first", "My name is Asha."); pid = next(iter(runners())); loaded(pid); finish(pid); ask(pid, "first", "What is my name?"); last = json.dumps(runners()[pid]["seen"][-1]); finish(pid)
        return "Asha" in last or "What is my name" not in last, f"the model saw {len(json.loads(last)['messages'])} message(s) in the second request"
    load("first", "a long question", 3600); pid = next(iter(runners())); loaded(pid)
    if name == "a-busy-model-ends-its-answer":
        command("stop", "first"); time.sleep(1); still = pid in runners(); st, x = finish(pid) if still else (0, {"text": ""}); time.sleep(.5)
        return not still or x["text"] != "first last" or pid in runners(), f"loaded one second after the stop: {still}, the answer: {x['text']!r}, still loaded at the end: {pid in runners()}"
    if name == "an-idle-model-leaves-on-time":
        finish(pid); t = time.time(); call("POST", "/api/generate", {"model": "first", "keep_alive": 3}); until(lambda: pid not in runners(), 10); took = time.time() - t
        return not 2.9 < took < 6, f"with 3 seconds, it left after {took:.1f} seconds"
    return None, "nobody wrote this check"

def shake(rng):
    """Time goes by: some files are two hours older."""
    for f in glob.glob(ROOT + "/blobs/sha256-*"):
        if rng.random() < .6: t = time.time() - 7200; os.utime(f, (t, t))

def answer(q):
    if q["do"] == "start":
        for port in 80, 81: threading.Thread(target=http.server.ThreadingHTTPServer(("0.0.0.0", port), Registry).serve_forever, daemon=True).start()
        if not until(server, 20): raise SystemExit("the build did not start")
        text = ["You are kind. {n}", "Answer in one line. {n}", "नमस्ते 🙂 {n}", "line one\n\nline two {n}", "say <b>\"yes\"</b> or 'no' {n}", "a \\ b # {n}"]
        return {"people": {"user": [None], "app": ["app-1", "app-2"], "idle-model": [None]}, "platform": "command-line", "shakes": True,
                "values": {"name": NAMES, "from": NAMES, "to": NAMES, "system-message": text, "messages": text, "keep-alive": [600, 1200, 3600, 7200]},
                "others": ["the last answer of a stopped model", "one more model when the memory is full", "a wrong digest", "create with nothing", "a name that is not there"]}
    if q["do"] == "store": return {"store": snapshot()}
    if q["do"] == "shake": shake(random.Random(q["seed"])); return {}
    if q["do"] == "statement": refuted, why = statement(q["name"]); print(q["name"], "|", why, file=sys.stderr); return {"refuted": refuted, "why": why}
    if q["do"] == "step":
        got = do(q["flow"], q["step"], q["who"], q["asked"], dict(q["picked"]), snapshot())
        if got is SKIP: return {"skip": True}
        done, reply, g = got; who, asked = q["who"], q["asked"]
    if q["do"] == "other":
        got = other(q["name"], random.Random(q["seed"]), snapshot())
        if got is SKIP: return {"skip": True}
        who, asked, st, r, g = got; done, reply = 200 <= st < 300, f"{st} {r.get('error', '')}"
    return {"who": who, "asked": asked, "done": done, "reply": reply, "gave": [{"thing": t, "id": i, "holds": h} for t, i, h in g]}

if __name__ == "__main__":
    for line in sys.stdin:
        try: reply = answer(json.loads(line))
        except Exception as e:
            import traceback; traceback.print_exc(); reply = {"error": f"{type(e).__name__}: {e} at {line[:300]}"}
        if os.environ.get("TRACE"): print(time.strftime("%H:%M:%S"), line.strip()[:400], "=>", json.dumps(reply, ensure_ascii=False)[:200], file=sys.stderr)
        print(json.dumps(reply, ensure_ascii=False), flush=True)
