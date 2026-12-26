"""The adapter for Uptime Kuma. How to ask for each step, and how to read the store. It judges nothing.
It reads one JSON message for each line, and answers with one line. The messages are in verify/README.md."""
import http.client, http.server, json, os, random, re, sqlite3, sys, threading, time, urllib.error, urllib.parse, urllib.request
HOST, DB, SITE = "kuma:3001", "/data/kuma.db", "http://listener:9000"
KNOWN = os.environ.get("KNOWN") == "1"      # leaves out the differences that evidence.md and questions.md already name
OUTCOME = {0: "down", 1: "up", 2: "pending", 3: "under-maintenance"}
PLAN = {"manual": "manual", "single": "single", "cron": "cron", "recurring-interval": "every-few-days", "recurring-weekday": "days-of-the-week",
        "recurring-day-of-month": "days-of-the-month"}
SLUGS, KEYS = ["home", "shop-1", "team", "status-a"], ["key-a", "key-b", "key-c", "key-d"]
rng, counter, fresh, gone = random.Random(7), iter(range(1, 10**9)), iter(range(10**9)), []

# -- Ways in: HTTP, the socket of the dashboard, and the memory of the server ----------------------------

def web(path, body=None, host=HOST, **query):
    url = f"http://{host}{path}" + ("?" + urllib.parse.urlencode(query) if query else "")
    r = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=30) as f: return f.status, f.read().decode(), f.headers
    except urllib.error.HTTPError as e: return e.code, e.read().decode(errors="replace"), e.headers

def peek(name, **body):
    st, text, _ = web("/" + name, body, "kuma:9100"); assert st == 200, text; return json.loads(text)

class Socket:
    """socket.io over HTTP long polling. A thread reads, so that the server keeps the session."""
    def __init__(s, cookie=None):
        s.head = {"Cookie": cookie} if cookie else {}; s.acks, s.names, s.news, s.last = {}, set(), threading.Condition(), 0
        s.put, s.path = http.client.HTTPConnection(HOST, timeout=60), "/socket.io/?EIO=4&transport=polling"
        s.path += "&sid=" + json.loads(s.ask(s.put, "GET")[1:])["sid"]
        s.ask(s.put, "POST", "40"); threading.Thread(target=s.read, daemon=True).start()
        end = time.time() + 10
        while ("monitorList" if cookie else "info") not in s.names and time.time() < end: time.sleep(.05)
        time.sleep(.5)
    def ask(s, line, method, body=None):
        line.request(method, s.path, body.encode() if body else None, {**s.head, "Content-Type": "text/plain;charset=UTF-8"})
        r = line.getresponse(); text = r.read().decode(); assert r.status == 200, (r.status, text); return text
    def read(s):
        line = http.client.HTTPConnection(HOST, timeout=60)
        while True:
            for p in s.ask(line, "GET").split("\x1e"):
                if p == "2": s.ask(http.client.HTTPConnection(HOST, timeout=60), "POST", "3")
                if p.startswith("42"): s.names.add(json.loads(p[p.index("["):])[0])
                if p.startswith("43"):
                    with s.news: s.acks[int(p[2:p.index("[")])] = json.loads(p[p.index("["):]); s.news.notify_all()
    def call(s, event, *args):
        s.put.close(); s.last += 1; n = s.last; s.ask(s.put, "POST", f"42{n}" + json.dumps([event, *args]))
        with s.news:
            assert s.news.wait_for(lambda: n in s.acks, 20), f"no answer to {event}"
            r = s.acks.pop(n)[0]; return bool(r.get("ok")), r

# -- The websites that are checked, and the place where messages arrive. Both are ours ----------------------

held, messages, lock = {}, [], threading.Condition()
class Site(http.server.BaseHTTPRequestHandler):
    """A website holds its answer until the adapter says what it is. So a check happens when verify asks for it."""
    def do_GET(s):
        me = {"answer": None}
        with lock:
            held.setdefault(s.path, []).append(me); lock.notify_all()
            lock.wait_for(lambda: me["answer"])
        try: s.send_response(me["answer"]); s.end_headers()
        except OSError: pass
    def do_POST(s):
        messages.append((s.path, json.loads(s.rfile.read(int(s.headers["Content-Length"]))))); s.send_response(200); s.end_headers()
    def log_message(s, *x): pass

def ids(x): return int(x[1:]) if x and x[1:].isdigit() else 0
def rows(sql, *values):
    c = sqlite3.connect(f"file:{DB}?mode=ro", uri=True, timeout=10); c.row_factory = sqlite3.Row
    try: return [dict(r) for r in c.execute(sql, values)]
    finally: c.close()

early = {}      # a first beat that comes at once: monitor to beat. It is in the store when verify asks for the check.
def due(i, answer):
    """The timer of a monitor runs out, and its website gives this answer. False when no check is running or planned."""
    m = rows("SELECT * FROM monitor WHERE id=?", i)
    if not m: return False
    if early.pop(i, None): return True
    path, before = f"/site/{i}", peek("memory").get(str(i)); count = lambda: rows("SELECT count(*) n FROM heartbeat WHERE monitor_id=?", i)[0]["n"]
    path = urllib.parse.urlparse(m[0]["url"] or "").path or path; n, end = count(), time.time() + 8
    if m[0]["type"] == "http" and before and before["next"] is None:
        with lock: lock.wait_for(lambda: held.get(path) or not m[0]["active"], 10)
    if not held.get(path) and not peek("due", id=i): return False
    while time.time() < end:
        with lock:
            for x in held.pop(path, []): x["answer"] = answer
            lock.notify_all()
        now = peek("memory").get(str(i))
        if (now and now["next"] != before["next"]) or (not before["live"] and count() > n): return True
        time.sleep(.01)
    raise AssertionError(f"the check of monitor {i} did not end")

# -- The store ------------------------------------------------------------------------------------------------

def second(text): return None if not text else int(time.mktime(time.strptime(text[:19].replace("T", " "), "%Y-%m-%d %H:%M:%S")))   # the container is in UTC
def snapshot():
    memory = peek("memory"); c = sqlite3.connect(f"file:{DB}?mode=ro", uri=True, timeout=10); c.row_factory = sqlite3.Row
    c.execute("BEGIN"); q = lambda s: [dict(r) for r in c.execute(s)]; yes = lambda x: "yes" if x else "no"
    def many(table, of, to, sign):
        d = {}
        for r in q(f"SELECT * FROM {table}"): d.setdefault(r[of], set()).add(f"{sign}{r[to]}")
        return lambda i: sorted(d.get(i, ()))
    def next_check(i):
        m = memory.get(str(i))      # nothing planned and running: the check is due since the start
        return None if not m else int((m["since"] if m["next"] is None or i in early else m["next"]) / 1000)
    tells, covers, shown = many("monitor_notification", "monitor_id", "notification_id", "c"), many("monitor_maintenance", "maintenance_id", "monitor_id", "m"), many("maintenance_status_page", "maintenance_id", "status_page_id", "p")
    s = {"channel": {f"c{r['id']}": {"name": r["name"], "service": json.loads(r["config"])["type"], "settings": r["config"], "on-by-default": yes(r["is_default"])} for r in q("SELECT * FROM notification")},
         "monitor": {f"m{r['id']}": {"name": r["name"], "kind": r["type"], "interval": r["interval"], "retry-interval": r["retry_interval"], "max-retries": r["maxretries"],
                     "resend-after": r["resend_interval"], "upside-down": yes(r["upside_down"]), "push-key": r["push_token"], "next-check": next_check(r["id"]),
                     "parent": f"m{r['parent']}" if r["parent"] else None, "tells": tells(r["id"]), "state": "active" if r["active"] else "paused"} for r in q("SELECT * FROM monitor")},
         "beat": {f"b{r['id']}": {"at": second(r["time"]), "outcome": OUTCOME[r["status"]], "words": r["msg"], "ping": r["ping"], "retries": r["retries"],
                  "important": yes(r["important"]), "about": f"m{r['monitor_id']}"} for r in q("SELECT * FROM heartbeat") if r["id"] not in early.values()},
         "page": {f"p{r['id']}": {"slug": r["slug"], "title": r["title"]} for r in q("SELECT * FROM status_page")},
         "page-group": {f"g{r['id']}": {"name": r["name"], "position": r["weight"], "on": f"p{r['status_page_id']}"} for r in q("SELECT * FROM `group`")},
         "placement": {f"s{r['id']}": {"position": r["weight"], "in": f"g{r['group_id']}", "shows": f"m{r['monitor_id']}"} for r in q("SELECT * FROM monitor_group")},
         "incident": {f"i{r['id']}": {"title": r["title"], "words": r["content"], "colour": r["style"], "posted-at": second(r["created_date"]), "pinned": yes(r["pin"]),
                      "on": f"p{r['status_page_id']}", "state": "open" if r["active"] else "resolved"} for r in q("SELECT * FROM incident")},
         "window": {f"w{r['id']}": {"title": r["title"], "words": r["description"], "timing": PLAN[r["strategy"]], "switched-on": yes(r["active"]),
                    "covers": covers(r["id"]), "shown-on": shown(r["id"])} for r in q("SELECT * FROM maintenance")}}
    c.close(); return s

# -- What a page gives to a visitor ------------------------------------------------------------------------------

def read(path):
    """KNOWN: each address is new, so the server gives no copy that it kept for some minutes."""
    st, text, _ = web(path, **({"fresh": next(fresh)} if KNOWN else {})); return st, json.loads(text) if text[:1] == "{" else {"msg": text[:80]}
def incident(x): return ("incident", f"i{x['id']}", {"title": x["title"], "words": x["content"], "colour": x["style"], "posted-at": second(x["createdDate"]),
                         "pinned": x["pin"], "on": f"p{x['status_page_id']}", "state": "open" if x["active"] else "resolved"})
def open_page(slug):
    st, r = read(f"/api/status-page/{slug}")
    if st != 200: return False, r, []
    page = rows("SELECT id FROM status_page WHERE slug=?", r["config"]["slug"]); out = [("page", f"p{page[0]['id']}" if page else "gone", {k: r["config"][k] for k in ("slug", "title")})]
    for g in r["publicGroupList"]:
        out.append(("page-group", f"g{g['id']}", {"name": g["name"], "position": g["weight"]}))
        for m in g["monitorList"]:      # the reply has no number for a placement: its place says it
            x = rows("SELECT id FROM monitor_group WHERE group_id=? AND monitor_id=?", g["id"], m["id"])
            out.append(("placement", f"s{x[0]['id']}" if x else "gone", {"in": f"g{g['id']}", "shows": f"m{m['id']}"}))
    found, cursor = {x["id"]: x for x in r["incidents"]}, None
    while True:
        path = f"/api/status-page/{slug}/incident-history"; q = ({"cursor": cursor} if cursor else {}) | ({"fresh": next(fresh)} if KNOWN else {})
        h = json.loads(web(path, **q)[1]); found |= {x["id"]: x for x in h["incidents"]}; cursor = h["nextCursor"]
        if not h["hasMore"]: return True, r, out + [incident(x) for x in found.values()]
def beats(slug, monitor):
    st, r = read(f"/api/status-page/heartbeat/{slug}"); name = {(x["monitor_id"], x["time"]): x["id"] for x in rows("SELECT id, monitor_id, time FROM heartbeat")}
    if st != 200 or str(monitor) not in r["heartbeatList"]: return False, {"msg": "not on this page"}, []
    return True, r, [("beat", f"b{name.get((monitor, x['time']), 0)}", {"outcome": OUTCOME[x["status"]], "at": second(x["time"]), "ping": x["ping"], **({"words": x["msg"]} if x["msg"] else {})})
                     for x in r["heartbeatList"][str(monitor)] if name.get((monitor, x["time"])) not in early.values()]

# -- The steps -----------------------------------------------------------------------------------------------------

def some(t, n=3):
    """Some that are there. Without KNOWN, now and then also one that somebody deleted after the form was opened."""
    all = [r["id"] for r in rows(f"SELECT id FROM {t}")]; x = rng.sample(all, min(len(all), rng.randrange(n + 1)))
    return x + ([rng.choice(gone)] if t == "monitor" and gone and not KNOWN and rng.random() < .15 else [])
def monitor(kind, name=None, **more):
    n = next(counter); groups = [r["id"] for r in rows("SELECT id FROM monitor WHERE type='group'")]
    free = [k for k in KEYS if not rows("SELECT id FROM monitor WHERE push_token=?", k)]
    m = {"type": kind, "name": name or f"{kind} {n} नमस्ते", "url": f"{SITE}/site/{n}", "method": "GET", "interval": rng.choice([1800, 3600]), "retryInterval": rng.choice([600, 900]),
         "resendInterval": rng.randrange(3), "maxretries": rng.randrange(4), "timeout": 1400, "upsideDown": rng.random() < .15, "maxredirects": 5, "accepted_statuscodes": ["200-299"],
         "notificationIDList": {str(c): True for c in some("notification")}, "parent": rng.choice(groups) if groups and rng.random() < .5 and not (KNOWN and kind == "group") else None,
         "kafkaProducerBrokers": [], "kafkaProducerSaslOptions": {"mechanism": "None"}, "conditions": [], "rabbitmqNodes": [], **more}
    if kind == "push": m["pushToken"] = free[0] if free else f"key-{n}"
    return m
def started(i):
    """A group, and a monitor in a running window, ask no website. Their first beat comes with the start. It is kept for the check."""
    m = rows("SELECT type, url FROM monitor WHERE id=?", i)[0]; path, end = urllib.parse.urlparse(m["url"] or "").path, time.time() + 10
    while peek("memory")[str(i)]["next"] is None:
        if held.get(path): return
        assert time.time() < end, f"monitor {i} did not start"; time.sleep(.005)
    if m["type"] != "push": early[i] = rows("SELECT max(id) n FROM heartbeat WHERE monitor_id=?", i)[0]["n"]
def window(timing, on=True):
    day = lambda n, form="%Y-%m-%d %H:%M": time.strftime(form, time.gmtime(time.time() + n * 86400)); h = time.gmtime().tm_hour
    return {"title": f"window {next(counter)}", "description": "we move the servers", "strategy": {v: k for k, v in PLAN.items()}[timing], "active": on, "intervalDay": 3,
            "timezoneOption": "UTC", "dateRange": rng.choice([[day(-1), day(1)], [day(1), day(2)]]) if timing == "single" else [day(-9), None], "cron": "30 3 * * *", "durationMinutes": 60,
            "timeRange": [{"hours": h, "minutes": 0}, {"hours": (h + 2) % 24, "minutes": 0}], "weekdays": [1, 3], "daysOfMonth": [1, "lastDay1"]}
def save_page(io, slug, new, title, monitors):
    groups, monitors = [], list(dict.fromkeys(monitors)); keep = [] if KNOWN else [r["id"] for r in rows("SELECT g.id FROM `group` g JOIN status_page p ON p.id=g.status_page_id WHERE p.slug=?", slug)]
    for n in range(rng.randrange(3)):
        groups.append({"name": f"group {n}", "monitorList": [{"id": m} for m in monitors[n::2]], **({"id": keep[n]} if n < len(keep) else {})})
    return io.call("saveStatusPage", slug, {"slug": new, "title": title, "description": "", "autoRefreshInterval": 300, "theme": "auto", "showTags": False, "footerText": "", "customCSS": "",
        "showPoweredBy": True, "analyticsType": None, "domainNameList": []}, "", groups)

LIMIT = {"add-a-channel": ("notification", 5), "make-a-page": ("status_page", 3), "plan-a-window": ("maintenance", 12), "post-an-incident": ("incident", 25)}
def do(flow, step, a, b):
    """Asks the build for one step. Gives: did it say yes, the reply, and what the reply gave. None: not asked."""
    io, i, p = admin, ids(b.get("monitor")), ids(b.get("page")); size = lambda t, w="1": rows(f"SELECT count(*) n FROM {t} WHERE {w}")[0]["n"]
    slug = (rows("SELECT slug FROM status_page WHERE id=?", p) or [{"slug": "no-such-page"}])[0]["slug"]; m = (rows("SELECT * FROM monitor WHERE id=?", i) or [{"type": None, "active": 0}])[0]
    if flow in LIMIT and step in ("add", "make", "plan", "post") and size(LIMIT[flow][0]) >= LIMIT[flow][1]: return None      # few of each, so that they meet
    if flow == "add-a-channel": n = next(counter); return *io.call("addNotification", {"name": f"hook {n}", "type": "webhook", "webhookURL": f"{SITE}/hook/{n}", "webhookContentType": "json", "isDefault": n % 3 == 0}, None), []
    if flow in ("add-a-monitor", "add-a-push-monitor"):
        push = flow != "add-a-monitor"
        if size("monitor", f"type {'=' if push else '!='} 'push'") >= (4 if push else 10): return None
        ok, r = io.call("add", monitor("push" if push else rng.choice(["http", "http", "group"])))
        if ok: started(r["monitorID"])
        return ok, r, []
    if flow in ("check-a-monitor", "wait-for-the-next-push"): ok = due(i, rng.choice([200, 200, 500])); return ok, {"msg": "" if ok else "no check is running or planned"}, []
    if flow == "push-a-result":
        if rows("SELECT id FROM monitor WHERE push_token=? AND id!=? AND active=1", a["key"], i): return None       # a key names its monitor: nobody can ask for another one
        return report(a["key"])
    if flow == "pause-a-monitor":
        if i in early: return None
        ok, r = io.call("pauseMonitor", i)
        if KNOWN: held.pop(urllib.parse.urlparse(m.get("url") or "").path, None)      # the website of a paused monitor never answers
        return ok, r, []
    if flow in ("resume-a-monitor", "resume-a-push-monitor"):
        if i in early or (KNOWN and m["active"]) or (m["type"] == "push") != ("push" in flow): return None      # the other flow has the same request
        ok, r = io.call("resumeMonitor", i)
        if ok: started(i)
        return ok, r, []
    if flow in ("delete-a-monitor", "delete-a-group-with-its-monitors"):
        x = io.call("deleteMonitor", i, flow != "delete-a-monitor"); gone.append(i); [early.pop(k) for k in list(early) if not rows("SELECT id FROM monitor WHERE id=?", k)]; return *x, []
    if flow == "make-a-page": n = next(counter); return *io.call("addStatusPage", f"page {n}", rng.choice(SLUGS)), []
    if flow == "arrange-a-page":
        busy = {r["monitor_id"] for r in rows("SELECT monitor_id FROM heartbeat GROUP BY monitor_id HAVING count(*)>60")} if KNOWN else set()      # a page shows the last 100
        return *save_page(io, slug, rng.choice([slug, slug, *SLUGS]), f"page {next(counter)}", [x for x in some("monitor", 5) if x not in busy]), []
    if step == "open":
        if a["address"] != slug and rows("SELECT id FROM status_page WHERE slug=?", a["address"]): return None      # an address names its page
        return open_page(a["address"])
    if step == "look-at-one-monitor":
        x = rows("SELECT monitor_id FROM monitor_group WHERE id=?", ids(b.get("placement"))); return beats(slug, x[0]["monitor_id"] if x else 0)
    if flow == "post-an-incident":
        if KNOWN and rows("SELECT id FROM incident WHERE status_page_id=? AND created_date>=?", p, time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime())): time.sleep(1.01)      # question 9
        n = next(counter); return *io.call("postIncident", slug, {"title": f"incident {n}", "content": "we look into it <b>now</b>", "style": rng.choice(["danger", "info"])}), []
    if flow == "resolve-an-incident":
        x = rows("SELECT p.slug FROM incident i JOIN status_page p ON p.id=i.status_page_id WHERE i.id=?", ids(b.get("incident"))); return *io.call("resolveIncident", x[0]["slug"] if x else slug, ids(b.get("incident"))), []
    w = ids(b.get("window"))
    if step == "plan": return *io.call("addMaintenance", window(rng.choice(list(PLAN.values())), rng.random() < .6)), []
    if step == "choose-monitors": return *io.call("addMonitorMaintenance", w, [{"id": x} for x in some("monitor")]), []
    if step == "choose-pages": return *io.call("addMaintenanceStatusPage", w, [{"id": x} for x in some("status_page")]), []
    if step == "switch": return *io.call("resumeMaintenance" if a["on"] == "yes" else "pauseMaintenance", w), []
    if step == "drop-ordinary-beats": peek("night", step=1); return True, {}, []
    if step == "drop-very-old-beats":       # this job does the first step again, so ask only when nothing is left for that
        if any(b["important"] == "no" and time.time() - 366 * 86400 < b["at"] < time.time() - 86400 for b in snapshot()["beat"].values()): return None
        peek("night", step=2); return True, {}, []
    raise ValueError(f"nobody wrote {flow}.{step}")

def report(key):
    st, text, _ = web(f"/api/push/{key}", msg="from a script", ping=rng.choice(["", 12, 250]), status=rng.choice(["up", "up", "down", "broken"])); return st == 200, json.loads(text), []

def other(name, r):
    """Ways in that have no flow of their own, or that the picks of verify seldom reach. Gives who asked, what, and the answer."""
    s = snapshot(); one = lambda t: ids(r.choice(list(s[t]))) if s[t] else 0; m, i, w, page = one("monitor"), one("incident"), one("window"), s["page"].get(f"p{one('page')}", {"slug": "none"})["slug"]
    if name == "push with a key that is in use":
        key = r.choice([x["push-key"] for x in s["monitor"].values() if x["push-key"]] or ["none"]); return "reporter", {"key": key}, report(key)
    if name == "change something without signing in":
        e = r.choice([("pauseMonitor", m), ("deleteMonitor", m, False), ("add", monitor("http")), ("postIncident", page, {"title": "x", "content": "y", "style": "info"}), ("resolveIncident", page, i),
                      ("addNotification", {"name": "x", "type": "webhook"}, None), ("addStatusPage", "x", "x-1"), ("addMaintenance", window("manual")), ("addMonitorMaintenance", w, []),
                      ("addMaintenanceStatusPage", w, []), ("pauseMaintenance", w), ("resumeMaintenance", w), ("resumeMonitor", m)]); return None, {}, (*visitor.call(*e), [])
    if name == "read something without signing in":
        e = r.choice([("getMonitor", m), ("getMonitorBeats", m, 24), ("getIncidentHistory", page, None), ("getMaintenance", w)]); ok, x = visitor.call(*e); g = []
        if ok and "monitor" in x: g = [("monitor", f"m{m}", {"name": x["monitor"]["name"]})]
        if ok and e[0] == "getMonitorBeats": g = [("beat", f"b{b['id']}", {"words": b["msg"]}) for b in x["data"]]
        if ok and "incidents" in x: g = [incident(v) for v in x["incidents"]]
        if ok and "maintenance" in x: g = [("window", f"w{w}", {"title": x["maintenance"]["title"]})]
        return None, {"address": page}, (ok, x, g)
    if name == "look at a monitor on its page":
        spot = r.choice(list(s["placement"].values()) or [None])
        if not spot: return None, {}, None
        slug = s["page"][s["page-group"][spot["in"]]["on"]]["slug"]; return None, {"address": slug}, beats(slug, ids(spot["shows"]))
    if name == "ask for the badge of a monitor":
        st, text, _ = web(f"/api/badge/{m}/status", fresh=next(fresh)); word = re.search(r"<title>[^<]*?(Up|Down|Pending|Maintenance|N/A)</title>", text); word = word[1] if word else "N/A"
        last = rows("SELECT max(id) n FROM heartbeat WHERE monitor_id=?", m)[0]["n"]; o = {"Maintenance": "under-maintenance"}.get(word, word.lower())
        return None, {}, (st == 200, {"msg": word}, [] if word == "N/A" or not last or last in early.values() else [("beat", f"b{last}", {"outcome": o})])

def shake(r):
    """Beats of another time. The night job keeps the last 100 of a monitor: with KNOWN the monitor also gets 100 of today, so that the old ones are not among them."""
    count = {x["monitor_id"]: x["n"] for x in rows("SELECT monitor_id, count(*) n FROM heartbeat GROUP BY monitor_id")}; busy = [m for m, n in count.items() if n >= 100]
    shown = {x["monitor_id"] for x in rows("SELECT monitor_id FROM monitor_group")}; all = [x["id"] for x in rows("SELECT id FROM monitor") if not (KNOWN and x["id"] in shown)]
    m = r.choice(busy) if len(busy) > 1 else r.choice(all) if all else None
    if m is None: return
    days = [.2 + n / 1000 for n in range(100 if m not in busy and (KNOWN or r.random() < .3) else 0)] + [1.5, 3, 40, 364, 366, 500]
    peek("sql", sql="INSERT INTO heartbeat (important, monitor_id, status, msg, time, retries, duration) VALUES (?,?,1,'old',?,0,0)",
         all=[[int(d > 1 and r.random() < .5), m, time.strftime("%Y-%m-%d %H:%M:%S.000", time.gmtime(time.time() - d * 86400))] for d in days])

# -- The statements ---------------------------------------------------------------------------------------------------

def statement(name):
    """Tries a statement of the package. Gives (refuted, why)."""
    n = next(counter); hook = f"/hook/{n}"; heard = lambda: [m["msg"] for p, m in messages if p == hook]
    c = admin.call("addNotification", {"name": f"hook {n}", "type": "webhook", "webhookURL": SITE + hook, "webhookContentType": "json"}, None)[1]["id"]
    ok, r = admin.call("add", monitor("http", notificationIDList={str(c): True}, maxretries=2, upsideDown=False, parent=None, resendInterval=0)); assert ok, r; i = r["monitorID"]
    def check(answer): assert due(i, answer), (peek("memory").get(str(i)), rows("SELECT * FROM heartbeat WHERE monitor_id=?", i)); time.sleep(.1); return OUTCOME[rows("SELECT status FROM heartbeat WHERE monitor_id=? ORDER BY id DESC LIMIT 1", i)[0]["status"]], len(heard())
    first = check(200); assert first == ("up", 0), first
    if name == "retries-come-first": saw = [check(500) for _ in range(3)]; return saw != [("pending", 0), ("pending", 0), ("down", 1)], f"result and messages after each check: {saw}"
    if name == "maintenance-is-quiet":
        w = admin.call("addMaintenance", window("manual"))[1]["maintenanceID"]; ok, r = admin.call("addMonitorMaintenance", w, [{"id": i}]); assert ok, r
        saw = [check(500) for _ in range(4)]; return any(x == "down" or n for x, n in saw), f"result and messages after each check: {saw}"
    return None, "nobody wrote this check"

admin = visitor = None
def setup():
    global admin, visitor
    end = time.time() + 90
    while True:
        try: web("/api/entry-page"); break
        except OSError: assert time.time() < end, "the build did not start"; time.sleep(.2)
    threading.Thread(target=http.server.ThreadingHTTPServer(("0.0.0.0", 9000), Site).serve_forever, daemon=True).start()
    st, text, head = web("/api/auth/sign-in/username", {"username": "root", "password": "Verify-123456"}); assert st == 200, text
    admin, visitor = Socket("; ".join(c.split(";")[0] for c in head.get_all("Set-Cookie"))), Socket()

def answer(q):
    if q["do"] == "start":
        setup(); snapshot()
        return {"people": {"admin": ["root"], "reporter": ["reporter"], "visitor": [None], "check-due": [None], "night": [None]}, "platform": "dashboard", "shakes": True,
                "values": {"address": SLUGS, "key": [*KEYS, "no-such-key"]},
                "others": ["push with a key that is in use", "change something without signing in", "read something without signing in", "look at a monitor on its page", "ask for the badge of a monitor"]}
    if q["do"] == "store": return {"store": snapshot()}
    if q["do"] == "shake": shake(random.Random(q["seed"])); return {}
    if q["do"] == "statement": refuted, why = statement(q["name"]); return {"refuted": refuted, "why": why}
    if q["do"] == "step": who, asked, x = q["who"], q["asked"], do(q["flow"], q["step"], q["asked"], q["picked"])
    if q["do"] == "other": who, asked, x = other(q["name"], random.Random(q["seed"]))
    if x is None: return {"skip": True}
    ok, r, g = x; return {"who": who, "asked": asked, "done": ok, "reply": str(r.get("msg", "")).split(" - ")[-1], "gave": [{"thing": t, "id": i, "holds": h} for t, i, h in g]}

if __name__ == "__main__":
    for line in sys.stdin:
        try: reply = answer(json.loads(line))
        except Exception as e: reply = {"error": f"{type(e).__name__}: {e} at {line[:300]}, line {e.__traceback__.tb_next and e.__traceback__.tb_next.tb_lineno}"}
        print(json.dumps(reply, ensure_ascii=False), flush=True)
