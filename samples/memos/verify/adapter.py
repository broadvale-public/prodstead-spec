"""The adapter for Memos. How to ask for each step, and how to read the store. It judges nothing.
It reads one JSON message for each line, and answers with one line. The messages are in verify/README.md."""
import hashlib, hmac, json, random, sqlite3, sys, urllib.request, urllib.error, urllib.parse, os, time, base64, threading, http.server
URL, DB = os.environ.get("URL", "http://memos:5230"), "/data/memos_prod.db"
UP = {"private": "PRIVATE", "protected": "PROTECTED", "public": "PUBLIC"}; DOWN = {v: k for k, v in UP.items()}
tokens, names = {}, {}
FLAT, COMMENTS = os.environ.get("FLAT") == "1", set()   # FLAT: no reply to a comment, because the package says "comments go too" for one level

def call(method, path, body=None, who=None, **query):
    url = f"{URL}/api/{path}" + ("?" + urllib.parse.urlencode(query, doseq=True) if query else "")
    r = urllib.request.Request(url, method=method, data=None if body is None else json.dumps(body).encode())
    r.add_header("Content-Type", "application/json")
    if who: r.add_header("Authorization", "Bearer " + tokens[who])
    try:
        with urllib.request.urlopen(r, timeout=20) as f: return f.status, json.loads(f.read() or b"{}")
    except urllib.error.HTTPError as e:
        t = e.read().decode(errors="replace")
        try: return e.code, json.loads(t)
        except ValueError: return e.code, {"message": t[:200]}

def rows(sql):
    c = sqlite3.connect(f"file:{DB}?mode=ro", uri=True, timeout=10); c.row_factory = sqlite3.Row
    try: return [dict(r) for r in c.execute(sql)]
    finally: c.close()

def snapshot():
    c = sqlite3.connect(f"file:{DB}?mode=ro", uri=True, timeout=10); c.row_factory = sqlite3.Row
    c.execute("BEGIN"); q = lambda s: [dict(r) for r in c.execute(s)]
    setting = {r["name"]: json.loads(r["value"]) for r in q("SELECT name, value FROM system_setting") if r["value"][:1] == "{"}
    memo = {r["id"]: r for r in q("SELECT * FROM memo")}
    parent = {r["memo_id"]: r["related_memo_id"] for r in q("SELECT * FROM memo_relation WHERE type='COMMENT'")}
    uid = lambda i: None if i is None else (memo[i]["uid"] if i in memo else f"gone-{i}")
    state = {"NORMAL": "active", "ARCHIVED": "archived"}
    s = {"instance": {"the-instance": {
            "visitors-allowed": "yes" if setting.get("ACCESS", {}).get("accessMode") == "INSTANCE_ACCESS_MODE_PUBLIC" else "no",
            "registration-open": "no" if setting.get("GENERAL", {}).get("disallowUserRegistration") else "yes"}},
         "account": {f"user-{r['id']}": {"username": r["username"], "email": r["email"] or None, "role": r["role"].lower(),
                     "state": state[r["row_status"]]} for r in q("SELECT * FROM user")},
         "memo": {r["uid"]: {"content": r["content"], "audience": DOWN.get(r["visibility"], r["visibility"]), "pinned": "yes" if r["pinned"] else "no",
                  "written-on": r["created_ts"], "changed-on": r["updated_ts"], "creator": f"user-{r['creator_id']}",
                  "parent": uid(parent.get(i)), "state": state[r["row_status"]]} for i, r in memo.items()},
         "attachment": {r["uid"]: {"filename": r["filename"], "content": f"{r['size']} bytes {r['reference']}", "owner": f"user-{r['creator_id']}",
                        "of-memo": uid(r["memo_id"])} for r in q("SELECT * FROM attachment")},
         "reaction": {f"r{r['id']}": {"kind": r["reaction_type"], "by": f"user-{r['creator_id']}", "on-memo": uid(r["memo_id"])} for r in q("SELECT * FROM reaction")},
         "preferences": {f"p-user-{r['id']}": {"first-audience": "private", "language": None, "theme": None, "owner": f"user-{r['id']}"} for r in q("SELECT id FROM user")},
         "webhook": {}}   # an account without a row has the start values
    for r in q("SELECT * FROM user_setting WHERE key IN ('GENERAL','WEBHOOKS')"):
        v, u = json.loads(r["value"]), f"user-{r['user_id']}"; v = v.get("general", v)
        if r["key"] == "GENERAL":
            s["preferences"]["p-" + u] = {"first-audience": DOWN.get(v.get("memoVisibility") or "PRIVATE"), "language": v.get("locale") or None,
                                          "theme": v.get("theme") or None, "owner": u}
        else:
            w = v.get("webhooks", [])
            for w in w.get("webhooks", []) if isinstance(w, dict) else w:
                s["webhook"][w["id"]] = {"title": w.get("title") or None, "address": w["url"], "signing-secret": w.get("signingSecret"), "owner": u}
    COMMENTS.clear(); COMMENTS.update(i for i, v in s["memo"].items() if v["parent"]); c.close(); return s

def signin(user, name):
    st, r = call("POST", "auth/signin", {"passwordCredentials": {"username": name, "password": "Verify-123456"}})
    assert st == 200, (st, r); tokens[user] = r["accessToken"]; names[user] = name

def setup():
    """An admin, three members, one more account to archive. The instance is open to visitors at the start."""
    end = time.time() + 15
    while True:
        try: urllib.request.urlopen(URL + "/healthz", timeout=2); break
        except OSError:
            if time.time() > end: raise SystemExit("the build did not start")
            time.sleep(.2)
    st, r = call("POST", "users", {"username": "root", "password": "Verify-123456", "role": "ADMIN", "state": "NORMAL"}); assert st == 200, r
    signin("user-1", "root")
    for n in "anna", "ben", "cara":
        st, r = call("POST", "users", {"username": n, "password": "Verify-123456", "role": "USER", "state": "NORMAL"}, "user-1"); assert st == 200, r
        signin(f"user-{rows('SELECT max(id) m FROM user')[0]['m']}", n)
    visitors(True)
def visitors(open):
    st, r = call("PATCH", "instance/settings/ACCESS", {"name": "instance/settings/ACCESS", "accessSetting": {"accessMode": "INSTANCE_ACCESS_MODE_" + ("PUBLIC" if open else "PRIVATE")}}, "user-1", updateMask="access_mode")
    assert st == 200, (st, r)
def registration(open):
    st, r = call("PATCH", "instance/settings/GENERAL", {"name": "instance/settings/GENERAL", "generalSetting": {"disallowUserRegistration": not open}}, "user-1", updateMask="disallow_user_registration")
    assert st == 200, (st, r)

def gave(r, *keep):
    m = r.get("memos", [r] if r.get("name", "").startswith("memos/") else [])
    return [("memo", x["name"].split("/")[1], {"content": x.get("content", ""), "audience": DOWN.get(x.get("visibility"))}) for x in m]

def pages(who, **q):
    out, token = {"memos": []}, ""
    while True:
        st, r = call("GET", "memos", None, who, pageSize=200, pageToken=token, **q)
        if st != 200: return st, r
        out["memos"] += r.get("memos", []); token = r.get("nextPageToken", "")
        if not token: return st, out

def do(flow, step, who, a, b):
    """Asks the build for one step. Gives the HTTP status, the reply, and what the reply gave of the store."""
    memo = b.get("memo"); at = f"memos/{memo}"
    if step == "open": st, r = call("GET", at, None, who); return st, r, gave(r) if st == 200 else []
    if flow == "browse-my-memos":
        st, r = pages(who, filter=f'parent == null && creator == "users/{names[who]}"'); return st, r, gave(r) if st == 200 else []
    if flow == "read-public-memos":
        st, r = pages(None, filter="parent == null"); return st, r, gave(r) if st == 200 else []
    if flow == "register": x = call("POST", "users", {"username": a["username"], "email": a["email"] or "", "password": "Verify-123456", "role": "USER", "state": "NORMAL"})
    if flow == "archive-an-account":
        n = b["name"]; x = call("PATCH", f"users/{n}", {"name": f"users/{n}", "username": n, "role": "USER", "state": "ARCHIVED"}, who, updateMask="state")
    if flow == "write-a-memo": x = call("POST", "memos", {"content": a["content"], "visibility": UP[a["audience"]], "state": "NORMAL"}, who)
    if flow == "edit-a-memo":
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        x = call("PATCH", at, {"name": at, "content": a["content"], "visibility": UP[a["audience"]], "state": "NORMAL", "updateTime": now}, who, updateMask="content,visibility,update_time")
    if flow == "edit-and-keep-the-time": x = call("PATCH", at, {"name": at, "content": a["content"], "visibility": UP[a["audience"]], "state": "NORMAL"}, who, updateMask="content,visibility")
    if flow == "pin-a-memo": x = call("PATCH", at, {"name": at, "content": "", "visibility": "PRIVATE", "state": "NORMAL", "pinned": a["pinned"] == "yes"}, who, updateMask="pinned")
    if flow == "look-after-a-memo": x = call("PATCH", at, {"name": at, "content": "by the admin", "visibility": "PROTECTED", "state": "NORMAL"}, who, updateMask="content,visibility")
    if flow.startswith(("archive-a-memo", "bring-back-a-memo")):
        x = call("PATCH", at, {"name": at, "content": "", "visibility": "PRIVATE", "state": "ARCHIVED" if flow[0] == "a" else "NORMAL"}, who, updateMask="state")
    if flow.startswith("remove-a-memo"): x = call("DELETE", at, None, who)
    if step == "upload": x = call("POST", "attachments", {"filename": a["filename"], "type": "text/plain", "content": base64.b64encode(a["content"].encode()).decode()}, who)
    if step == "save-the-memo":
        f = f"attachments/{b['attachment']}"; have = [f"attachments/{r['uid']}" for r in rows(f"SELECT a.uid FROM attachment a JOIN memo m ON m.id=a.memo_id WHERE m.uid='{memo}'")]
        x = call("PATCH", at + "/attachments", {"name": at, "attachments": [{"name": n, "filename": "x", "type": "text/plain"} for n in dict.fromkeys(have + [f])]}, who)
    if flow == "comment" and step == "send": x = call("POST", "memos", {"content": a["content"], "visibility": UP[a["audience"]], "state": "NORMAL", "parent": at}, who)
    if flow == "react" and step == "react": x = call("POST", at + "/reactions", {"parent": at, "reaction": {"reactionType": a["kind"]}}, who)
    if flow.startswith("take-back-a-reaction"):
        r = rows(f"SELECT r.id, m.uid FROM reaction r JOIN memo m ON m.id=r.memo_id WHERE r.id={b['reaction'][1:] if b['reaction'] != 'none' else 0}")
        x = call("DELETE", f"memos/{r[0]['uid']}/reactions/{r[0]['id']}", None, who) if r else (404, {})
    if flow == "set-preferences":
        n = names.get(b["preferences"][2:], "nobody"); k = f"users/{n}/settings/GENERAL"
        x = call("PATCH", k, {"name": k, "generalSetting": {"memoVisibility": UP[a["audience"]], "locale": a["language"] or "", "theme": a["theme"] or ""}}, who, updateMask="memo_visibility,locale,theme")
    if flow == "add-a-webhook": x = call("POST", f"users/{names[who]}/webhooks", {"displayName": a["title"] or "", "url": a["address"]}, who)
    return *x, []

def prepare(flow, b, store):
    if flow == "archive-an-account" and b.get("account") in store["account"]: b["name"] = store["account"][b["account"]]["username"]

def other(name, rng, store):
    """Requests that are possible in Memos and have no flow of their own in the package."""
    pick = lambda t: rng.choice(list(store[t])) if store[t] else "none"
    who, m = rng.choice(list(tokens) + [None]), pick("memo"); at = f"memos/{m}"; full = {"name": at, "content": "changed by hand", "visibility": "PRIVATE", "state": "NORMAL"}
    def read(path): st, r = call("GET", path, None, who); return st, r, gave(r) if st == 200 else []
    def send(*x, **q): return *call(*x, **q), []
    return who, *{
        "open a memo by its name": ({}, lambda: read(at)),
        "list all memos": ({}, lambda: (lambda x: (*x, gave(x[1]) if x[0] == 200 else []))(pages(who))),
        "pin a memo": ({"pinned": "yes"}, lambda: send("PATCH", at, {**full, "pinned": True}, who, updateMask="pinned")),
        "change only the text": ({"content": full["content"], "audience": store["memo"].get(m, {}).get("audience")}, lambda: send("PATCH", at, full, who, updateMask="content")),
        "remove a memo": ({}, lambda: send("DELETE", at, None, who)),
    }[name]

got = []
class Hook(http.server.BaseHTTPRequestHandler):
    def do_POST(s):
        body = s.rfile.read(int(s.headers["Content-Length"])); got.append((dict(s.headers), body)); s.send_response(200); s.end_headers()
    def log_message(s, *x): pass

def statement(name):
    """Tries a statement of the package. Gives (refuted, why)."""
    A, B, C = "user-2", "user-3", "user-4"
    def new(who, text, parent=None):
        flow = ("comment", "send") if parent else ("write-a-memo", "save")
        st, r, _ = do(*flow, who, {"content": text, "audience": "public"}, {"memo": parent}); assert st == 200, r; return r["name"].split("/")[1]
    if name == "tags-follow-the-text":
        m = new(A, "plan #work/plan"); by = lambda t: [x["name"] for x in pages(A, filter=f'"{t}" in tags')[1].get("memos", [])]
        first = f"memos/{m}" in by("work"); do("edit-a-memo", "save", A, {"content": "plan #home", "audience": "public"}, {"memo": m}); second = f"memos/{m}" in by("work")
        return not first or second, f"found before: {first}, found after: {second}"
    if name == "comments-go-with-the-memo":
        m = new(A, "top"); c = new(B, "comment", m); d = new(C, "reply", c); do("remove-a-memo", "remove", A, {}, {"memo": m})
        left = [w for w, x in ((B, c), (C, d)) if call("GET", f"memos/{x}", None, w)[0] == 200]; return bool(left), f"still there for {left}"
    if name == "the-same-reaction-counts-once":
        m = new(A, "react here"); replies = [do("react", "react", B, {"kind": "👍"}, {"memo": m})[0] for _ in range(2)]
        n = len(call("GET", f"memos/{m}", None, B)[1].get("reactions", [])); return n != 1 or replies[1] != 200, f"{n} reactions, second reply {replies[1]}"
    if name == "a-webhook-hears-about-changes":
        st, r, _ = do("add-a-webhook", "add", C, {"title": "t", "address": "http://listener:9000/statement"}, {}); assert st == 200, r; time.sleep(1); got.clear()
        key = next(w["signing-secret"] for w in snapshot()["webhook"].values() if w["address"].endswith("/statement")); key = base64.b64decode(key[6:]) if key.startswith("whsec_") else key.encode()
        m = new(C, "hear me"); do("edit-a-memo", "save", C, {"content": "again", "audience": "public"}, {"memo": m}); do("remove-a-memo", "remove", C, {}, {"memo": m})
        def signed():
            low = [({k.lower(): v for k, v in h.items()}, b) for h, b in list(got)]
            return {json.loads(b).get("activityType") for h, b in low if h.get("webhook-signature", "")[3:] == base64.b64encode(hmac.new(key, f"{h['webhook-id']}.{h['webhook-timestamp']}.".encode() + b, hashlib.sha256).digest()).decode()}
        end = time.time() + 5
        while len(signed()) < 3 and time.time() < end: time.sleep(.05)
        return len(signed()) < 3, f"signed events: {sorted(signed())}"
    return None, "nobody wrote this check"

def answer(q):
    if q["do"] == "start":
        setup(); snapshot()
        threading.Thread(target=http.server.ThreadingHTTPServer(("0.0.0.0", 9000), Hook).serve_forever, daemon=True).start()
        return {"people": {"admin": ["user-1"], "member": list(tokens), "visitor": [None]}, "platform": "api", "shakes": True,
                "values": {"username": ["u{n}"], "email": ["m{n}@example.test"], "address": ["http://listener:9000/hook"], "kind": ["👍", "❤️", "🎉"],
                           "language": ["en", "hi"], "theme": ["paper", "default-dark"], "filename": ["a.txt", "photo one.png", "नोट.txt"],
                           "content": ["buy milk #home {n}", "#work/plan call Ben {n}", "line one\n\nline two {n}", "नमस्ते 🙂 {n}", "`code` and **bold** {n}", " x {n} "]},
                "others": ["open a memo by its name", "list all memos", "pin a memo", "change only the text", "remove a memo"]}
    if q["do"] == "store": return {"store": snapshot()}
    if q["do"] == "shake": rng = random.Random(q["seed"]); visitors(rng.random() < .6); registration(rng.random() < .6); return {}
    if q["do"] == "statement": refuted, why = statement(q["name"]); return {"refuted": refuted, "why": why}
    if q["do"] == "step":
        flow, a, b = q["flow"], q["asked"], dict(q["picked"])
        if flow == "archive-an-account" and b.get("account") in tokens and b["account"] != "user-1": return {"skip": True}   # the persons of the test stay active
        if FLAT and flow == "comment" and b.get("memo") in COMMENTS: return {"skip": True}
        if flow == "archive-an-account" : prepare(flow, b, snapshot())
        for t in ("memo", "attachment", "preferences", "account"): b.setdefault(t, "none")
        b.setdefault("name", "none"); b.setdefault("reaction", "none")
        st, r, g = do(flow, q["step"], q["who"], a, b); who, asked = q["who"], a
    if q["do"] == "other":
        who, asked, send = other(q["name"], random.Random(q["seed"]), snapshot()); st, r, g = send()
    return {"who": who, "asked": asked, "done": 200 <= st < 300, "reply": f"{st} {r.get('message', '')}", "gave": [{"thing": t, "id": i, "holds": h} for t, i, h in g]}

for line in sys.stdin:
    try: reply = answer(json.loads(line))
    except Exception as e: reply = {"error": f"{type(e).__name__}: {e} at {line[:300]}"}
    print(json.dumps(reply, ensure_ascii=False), flush=True)
