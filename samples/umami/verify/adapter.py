"""The adapter for Umami. How to ask for each step, and how to read the store. It judges nothing.
It reads one JSON message for each line, and answers with one line. The messages are in verify/README.md."""
import http.client, json, os, random, sys, time, urllib.parse
import psycopg
OLD = os.environ.get("OLD_TOKENS") == "1"   # also send events with the token of a session that is gone: question 6
NONE, FAR = "00000000-0000-4000-8000-000000000000", {"startAt": 0, "endAt": 4102444800000}
UP = {"owner": "team-owner", "manager": "team-manager", "helper": "team-member", "view-only": "team-view-only"}; DOWN = {v: k for k, v in UP.items()}
KIND = {1: "page-view", 2: "custom"}
PEOPLE = {n: f"{i}0000000-0000-4000-8000-000000000001" for i, n in enumerate(("anna", "ben", "cara"), 1)}
CODES, SLUGS = ["code-a", "code-b"], ["page-a", "page-b"]
tokens, visitors, guests = {}, {}, {}   # the sign-in of a person; what the browser of a session knows; the token of an opened share
db = web = ADMIN = None; count = 0

def call(method, path, body=None, who=None, head=None, **query):
    global web
    path = "/api/" + path + ("?" + urllib.parse.urlencode(query) if query else "")
    head = {"Content-Type": "application/json", **({"Authorization": "Bearer " + tokens[who]} if who else {}), **(head or {})}
    for last in False, True:
        try:
            web = web or http.client.HTTPConnection("umami", 3000, timeout=20)
            web.request(method, path, None if body is None else json.dumps(body).encode(), head); r = web.getresponse(); text = r.read(); break
        except (http.client.RemoteDisconnected, ConnectionResetError, BrokenPipeError):   # the server closed a quiet connection
            web = None
            if last: raise
    try: return r.status, json.loads(text)
    except ValueError: return r.status, {"message": text[:200].decode(errors="replace")}

TABLES = {"team": "select team_id id, name, access_code from team", "member": "select team_user_id id, team_id, user_id, role from team_user",
    "website": "select website_id id, name, domain, floor(extract(epoch from reset_at)) reset_at, user_id, team_id from website",
    "session": "select session_id id, website_id, browser, os, device, country, distinct_id from session",
    "event": "select event_id id, event_type, event_name, url_path, referrer_domain, visit_id, floor(extract(epoch from created_at)) at, website_id, session_id from website_event where event_type in (1, 2)",
    "property": "select event_data_id id, data_key, replace(string_value, '.0000', '') string_value, website_event_id from event_data", "link": "select website_id, session_id, distinct_id from session_link",
    "about": "select session_data_id id, data_key, replace(string_value, '.0000', '') string_value, session_id from session_data",
    "report": "select report_id id, name, type, website_id, user_id from report where type in ('goal', 'funnel')",
    "share": "select share_id id, name, slug, entity_id, parameters from share where share_type = 1"}
READ = "select json_build_object(" + ", ".join(f"'{n}', (select coalesce(json_agg(t), '[]') from ({q}) t)" for n, q in TABLES.items()) + ")"   # one statement, so one moment

def yes(v): return None if v is None else "yes" if v else "no"
def sections(p): return {"show-overview": yes(p.get("overview")), "show-events": yes(p.get("events"))}
def snapshot():
    t = db.execute(READ).fetchone()[0]; by = lambda rows, f: {r["id"]: f(r) for r in t[rows]}
    return {"team": by("team", lambda r: {"name": r["name"], "access-code": r["access_code"]}),
        "team-member": by("member", lambda r: {"role": DOWN.get(r["role"], r["role"]), "team": r["team_id"], "member": r["user_id"]}),
        "website": by("website", lambda r: {"name": r["name"], "domain": r["domain"], "reset-at": r["reset_at"], "owner": r["user_id"], "team": r["team_id"]}),
        "session": by("session", lambda r: {"code": r["id"], "browser": r["browser"], "system": r["os"], "device": r["device"], "country": r["country"],
                                            "visitor-id": r["distinct_id"], "website": r["website_id"]}),
        "event": by("event", lambda r: {"kind": KIND[r["event_type"]], "name": r["event_name"], "path": r["url_path"], "at": r["at"], "referrer-domain": r["referrer_domain"],
                                        "visit": r["visit_id"], "website": r["website_id"], "session": r["session_id"]}),
        "event-property": by("property", lambda r: {"key": r["data_key"], "value": r["string_value"], "event": r["website_event_id"]}),
        "session-link": {f"{r['session_id']} {r['distinct_id']}": {"visitor-id": r["distinct_id"], "website": r["website_id"], "session": r["session_id"]} for r in t["link"]},
        "session-property": by("about", lambda r: {"key": r["data_key"], "value": r["string_value"], "session": r["session_id"]}),
        "saved-report": by("report", lambda r: {"name": r["name"], "kind": r["type"], "website": r["website_id"], "creator": r["user_id"]}),
        "share": by("share", lambda r: {"name": r["name"], "slug": r["slug"], **sections(r["parameters"]), "website": r["entity_id"]})}

# -- What a reply gives of the store ------------------------------------------------------------------

def seconds(text): return None if text is None else int(time.mktime(time.strptime(text[:19], "%Y-%m-%dT%H:%M:%S")))   # the container is in UTC
def a_website(r): return "website", r["id"], {"name": r["name"], "domain": r["domain"], "reset-at": seconds(r["resetAt"]), "owner": r["userId"], "team": r["teamId"]}
def a_team(r): return "team", r["id"], {"name": r["name"], **({"access-code": r["accessCode"]} if "accessCode" in r else {})}
def a_member(r): return "team-member", r["id"], {"role": DOWN[r["role"]], "team": r["teamId"], "member": r["userId"]}
def a_report(r): return "saved-report", r["id"], {"name": r["name"], "kind": r["type"], "website": r["websiteId"], "creator": r["userId"]}
def a_share(r): return "share", r["id"], {"name": r["name"], "slug": r["slug"], **sections(r["parameters"]), "website": r["entityId"]}
def an_event(r): return "event", r["id"], {"kind": KIND[r["eventType"]], "name": r["eventName"], "path": r["urlPath"], "at": seconds(r["createdAt"]), "referrer-domain": r["referrerDomain"],
                                           "visit": r["visitId"], "website": r["websiteId"], "session": r["sessionId"]}
def a_session(r): return "session", r["id"], {"code": r["id"], "browser": r["browser"], "system": r["os"], "device": r["device"], "country": r["country"], "website": r["websiteId"]}
def only_id(r): return "event", r["id"], {}   # verify does not know the asked times when it judges what a reply gave. A guest gets the same list, with all it holds.
def one(f, x): return *x, [f(x[1])] if x[0] == 200 else []
def no(x): return *x, []
def pages(f, path, who=None, head=None, **query):
    """All pages of a list."""
    gave, page = [], 1
    while True:
        st, r = call("GET", path, None, who, head, page=page, pageSize=100, **query)
        if st != 200: return st, r, gave
        gave += [g for x in r["data"] for g in ([f(x)] if f != a_team else [f(x), *map(a_member, x["members"])])]; page += 1
        if len(r["data"]) < 100: return st, r, gave
def plus(*all):
    """Several requests for one step. It is done when each one is."""
    gave = []
    for ask in all:
        st, r, g = ask()
        if st != 200: return st, r, []
        gave += g
    return st, r, gave

# -- The page that is measured ------------------------------------------------------------------------

BROWSERS = ["Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"]
def visitor():
    global count; count += 1
    return {"ip": f"8.{count >> 16 & 255}.{count >> 8 & 255}.{count & 255}", "token": None, "ua": BROWSERS[count % 3], "id": None, "born": None}   # id: what the page knows; born: the id that is part of the code of the session
def send(kind, website, v, token=True, **more):
    """One request of the tracker. A page that was just loaded has no token yet."""
    body = {"website": website, "hostname": "shop.example", "language": "en-US", "screen": "1920x1080", **{k: x for k, x in more.items() if x is not None}}
    head = {"User-Agent": v["ua"], "X-Forwarded-For": v["ip"], "CF-IPCountry": "IN", **({"x-umami-cache": v["token"]} if token and v["token"] else {})}
    st, r = call("POST", "send", {"type": kind, "payload": body}, None, head)
    if st == 200 and "sessionId" in r:
        i = r["sessionId"]; visitors[i] = {**v, "token": r["cache"], "website": website, "id": more.get("id"), "born": visitors[i]["born"] if i in visitors else more.get("id")}
    return st, r, [("session", r["sessionId"], {"code": r["sessionId"]})] if "sessionId" in r else []
def data(rng): return rng.choice([None, {"plan": "pro"}, {"plan": "free", "size": {"width": 3}}, {"colour": "नीला", "ready": True}])

# -- The steps ----------------------------------------------------------------------------------------

GOAL = {"type": "path", "value": "/pricing"}; FUNNEL = {"window": 60, "steps": [{"type": "path", "value": "/"}, {"type": "path", "value": "/pricing"}]}
def share_of(a): return {"overview": a["overview"] == "yes", "events": a["events"] == "yes"}
def as_guest(share): return {"x-umami-share-token": guests.get(share, "none"), "x-umami-share-context": "1"}
def open_share(slug):
    st, r = call("GET", "share/" + urllib.parse.quote(slug, safe=""))
    if st != 200: return st, r, []
    guests[r["shareId"]] = r["token"]
    return st, r, []

def do(flow, step, who, a, b, rng):
    w, team, session, share = (b.get(k, NONE) for k in ("website", "team", "session", "share")); at = f"websites/{w}"; v = visitors.get(session)
    page = lambda: one(a_website, call("GET", at, None, who))
    visit = f"websites/{v['website'] if v else NONE}/sessions/{session}"
    when = {"startAt": int(a["from"]) * 1000, "endAt": int(a["until"]) * 1000 + 999} if "from" in a else {}
    if flow == "add-website": return one(a_website, call("POST", "websites", {k: x for k, x in a.items() if x is not None}, who))
    if flow == "add-website-for-a-team": return one(a_website, call("POST", "websites", {**a, "teamId": team}, who))
    if flow == "change-website": return one(a_website, call("POST", at, a, who))
    if flow == "move-website-to-team": return one(a_website, call("POST", at + "/transfer", {"teamId": team}, who))
    if flow == "take-website-out-of-team": return one(a_website, call("POST", at + "/transfer", {"userId": who}, who))
    if flow == "reset-website": return no(call("POST", at + "/reset", {}, who))
    if flow == "delete-website": return no(call("DELETE", at, None, who))
    if flow == "start-team": st, r = call("POST", "teams", a, who); return st, r, [a_team(r[0]), a_member(r[1])] if st == 200 else []
    if flow == "join-team": return one(a_member, call("POST", "teams/join", {"accessCode": a["code"]}, who))
    if flow == "see-team": st, r = call("GET", f"teams/{team}", None, who); return st, r, [a_team(r), *map(a_member, r["members"])] if st == 200 else []
    if flow == "see-access-code":   # the reply without the code is a no
        st, r = call("GET", f"teams/{team}", None, who); return (st, r, [a_team(r)]) if "accessCode" in r else (401, {"message": "no code in the reply"}, [])
    if flow == "record-first-event": return send("event", w, visitor(), url=a["path"], name=a["event-name"], data=data(rng), referrer=rng.choice([None, "https://news.example/a?b=c"]))
    if flow == "record-next-event": same = rng.random() < .6; return send("event", v["website"], v, same, url=a["path"], name=a["event-name"], data=data(rng), id=v["id" if same else "born"])
    if flow == "record-event-with-an-id": return send("event", v["website"], v, url=a["path"], name=a["event-name"], id=a["visitor-id"], data=data(rng))
    if flow == "identify-visitor": return send("identify", v["website"], v, id=a["visitor-id"], data=data(rng))
    if flow == "identify-new-visitor": return send("identify", w, visitor(), id=a["visitor-id"], data=data(rng))
    if flow == "identify-again": return send("identify", v["website"], v, id=a["visitor-id"], data=data(rng))
    if flow == "describe-visitor": return send("identify", v["website"], v, data=data(rng) or {"plan": "team"})
    if flow == "see-overview": return plus(page, lambda: no(call("GET", at + "/stats", None, who, **when)))
    if flow == "see-events": return plus(page, lambda: pages(only_id, at + "/events", who, **when))
    if flow == "see-visitor":
        def about():   # the reply has no id for a property, so its session and key say which one it is
            st, r = call("GET", visit + "/properties", None, who); ids = {(p["session"], p["key"]): i for i, p in snapshot()["session-property"].items()}
            return st, r, [("session-property", ids.get((x["sessionId"], x["dataKey"]), "none"), {"key": x["dataKey"], "value": x["stringValue"], "session": x["sessionId"]}) for x in r] if st == 200 else []
        return plus(lambda: one(a_session, call("GET", visit, None, who)), about)
    if flow == "delete-visitor": return no(call("DELETE", visit, None, who))
    if flow == "save-report": return one(a_report, call("POST", f"{at}/{a['kind']}s", {"name": a["name"], "parameters": GOAL if a["kind"] == "goal" else FUNNEL}, who))
    if flow == "see-saved-reports": return plus(page, lambda: pages(a_report, at + "/goals", who), lambda: pages(a_report, at + "/funnels", who))
    if flow == "share-website": return one(a_share, call("POST", at + "/shares", {"name": a["name"], "parameters": share_of(a)}, who))
    if flow == "see-shares": return plus(page, lambda: pages(a_share, at + "/shares", who))
    if flow == "change-share": return one(a_share, call("POST", f"share/id/{share}", {"name": a["name"], "slug": a["slug"], "parameters": share_of(a)}, who))
    if flow == "stop-sharing": return no(call("DELETE", f"share/id/{share}", None, who))
    if step == "open": return open_share(a["slug"])
    if flow == "open-shared-page": return plus(lambda: one(a_website, call("GET", at, None, None, as_guest(share))), lambda: no(call("GET", at + "/stats", None, None, as_guest(share), **FAR)))
    if flow == "open-shared-events": return pages(an_event, at + "/events", None, as_guest(share), **FAR)
    raise ValueError(f"no such step: {flow}.{step}")

def not_this_step(q, s):
    """Umami finds the team by the code, the share by the address, and the visitor by the browser. So a request cannot always ask for the picked one,
    and the same request can be another step of the package. Then this step is not asked. The requests in `other` have no such choice."""
    flow, a, b = q["flow"], q["asked"], q["picked"]
    most = {"start-team": ("team", 4), "add-website": ("website", 4), "add-website-for-a-team": ("website", 4), "share-website": ("share", 3)}.get(flow)
    if most and len(s[most[0]]) > most[1]: return True   # few of each, so that two picks meet more often
    if flow == "join-team": return any(t["access-code"] == a["code"] and i != b.get("team") for i, t in s["team"].items())
    if flow.startswith("open-shared") and "slug" in a: return any(x["slug"] == a["slug"] and i != b.get("share") for i, x in s["share"].items())
    if flow in ("record-next-event", "record-event-with-an-id", "identify-visitor", "identify-again", "describe-visitor"):
        if b.get("session") not in visitors: return True
        linked = {k["visitor-id"] for k in s["session-link"].values() if k["session"] == b["session"]}; v = visitors[b["session"]]
        if flow == "describe-visitor": return v["born"] is not None
        if flow == "identify-again": return a["visitor-id"] not in linked
        named = v["id"] or s["session"][b["session"]]["visitor-id"] or linked
        return flow != "record-next-event" and bool(named)
    return False

def other(name, rng, s):
    """Requests that Umami knows, with free choices."""
    pick = lambda t: rng.choice(sorted(s[t])) if s[t] else NONE
    who, w, share, v = rng.choice(list(tokens)), pick("website"), pick("share"), visitors.get(pick("session")); at = f"websites/{w}"; page = f"page-{rng.randrange(3)}"
    if name == "list my websites": return who, {}, lambda: pages(a_website, "websites", who, includeTeams="true")
    if name == "list my teams": return who, {}, lambda: pages(a_team, "teams", who)
    if name == "list the visitors": return who, {}, lambda: pages(a_session, at + "/sessions", who, **FAR)
    if name == "open one share": return who, {}, lambda: one(a_share, call("GET", f"share/id/{share}", None, who))
    if name == "give a website to somebody else":
        to = rng.choice([p for p in tokens if p != who]); return who, {}, lambda: one(a_website, call("POST", at + "/transfer", {"userId": to}, who))
    if name == "join with a code": code = rng.choice(CODES); return who, {"code": code}, lambda: one(a_member, call("POST", "teams/join", {"accessCode": code}, who))
    if name == "share in the old way":
        a = {"name": s["website"].get(w, {}).get("name"), "overview": "yes", "events": "yes"}; slug = f"old-way-{rng.randrange(10 ** 9)}"
        return who, a, lambda: no(call("POST", at, {"shareId": slug}, who)) if len(s["share"]) < 5 else None
    if name == "a guest looks at everything":
        path, f, more = rng.choice([("/events", an_event, FAR), ("/sessions", a_session, FAR), ("/goals", a_report, {}), ("/shares", a_share, {})]); g = rng.choice(sorted(guests)) if guests else NONE
        at = f"websites/{s['share'].get(g, {}).get('website', w) if rng.random() < .8 else w}"; return None, {}, lambda: pages(f, at + path, None, as_guest(g), **more)
    if name == "identify as anybody":
        i = f"visitor {rng.randrange(6)}"; return page, {"visitor-id": i}, lambda: v and send("identify", v["website"], v, rng.random() < .7, id=i, data=data(rng))
    if name == "send an event as anybody":
        i, a = rng.choice([None, f"visitor {rng.randrange(6)}"]), {"path": "/anybody", "event-name": rng.choice([None, "signup"])}
        return page, {**a, "visitor-id": i}, lambda: v and send("event", v["website"] if rng.random() < .7 else w, v, rng.random() < .7, url=a["path"], name=a["event-name"], id=i)
    if name == "send an event with an old token":
        gone = [x for i, x in sorted(visitors.items()) if i not in s["session"]]; x = rng.choice(gone) if gone else None
        return page, {"path": "/old", "event-name": None}, lambda: x and send("event", x["website"], x, url="/old", id=x["id"])
    raise ValueError(name)
OTHERS = ["list my websites", "list my teams", "list the visitors", "open one share", "give a website to somebody else", "join with a code", "share in the old way", "a guest looks at everything",
          "identify as anybody", "send an event as anybody"] + ["send an event with an old token"] * OLD

# -- Start, settings and statements -------------------------------------------------------------------

def good(x): assert x[0] == 200, x; return x[1]
def setup():
    """Three members, and a team of each. The roles in the teams change in shake()."""
    global db, web, ADMIN
    end = time.time() + 60
    while True:
        try: good(call("GET", "heartbeat")); break
        except (OSError, AssertionError, http.client.HTTPException):
            if time.time() > end: raise SystemExit("the build did not start")
            web = None; time.sleep(.3)
    db = psycopg.connect("postgresql://postgres:test@db:5432/postgres", autocommit=True)
    ADMIN = {"Authorization": "Bearer " + good(call("POST", "auth/login", {"username": "admin", "password": "umami"}))["token"]}
    for n, i in PEOPLE.items():
        good(call("POST", "users", {"id": i, "username": n, "password": "Verify-123456", "role": "user"}, None, ADMIN))
        tokens[i] = good(call("POST", "auth/login", {"username": n, "password": "Verify-123456"}))["token"]
        good(call("POST", "teams", {"name": f"team of {n}"}, i))
    for n in range(4): shake(random.Random(n))
def shake(rng):
    """What no flow of the package changes: the roles in a team. An administrator does it. Two teams get a code, and two shares an address, that `values` has."""
    s = snapshot(); teams = sorted(s["team"])
    for c in CODES:
        if teams and not any(t["access-code"] == c for t in s["team"].values()): t = rng.choice(teams); s["team"][t]["access-code"] = c; good(call("POST", f"teams/{t}", {"accessCode": c}, None, ADMIN))
    for x in SLUGS:
        free = sorted(i for i, h in s["share"].items() if h["slug"] not in SLUGS)
        if free and not any(h["slug"] == x for h in s["share"].values()):
            i = rng.choice(free); h = s["share"][i]; h["slug"] = x
            good(call("POST", f"share/id/{i}", {"name": h["name"], "slug": x, "parameters": {"overview": h["show-overview"] == "yes", "events": h["show-events"] == "yes"}}, None, ADMIN))
    for t in teams:
        p, role = rng.choice(list(PEOPLE.values())), rng.choice(["manager", "helper", "view-only", None]); has = next((m["role"] for m in s["team-member"].values() if (m["team"], m["member"]) == (t, p)), None)
        if has == "owner" or not has and not role: continue
        if not role: good(call("DELETE", f"teams/{t}/users/{p}", None, None, ADMIN))
        elif has: good(call("POST", f"teams/{t}/users/{p}", {"role": UP[role]}, None, ADMIN))
        else: good(call("POST", f"teams/{t}/users", {"role": UP[role], "userId": p}, None, ADMIN))

def statement(name):
    """Tries a statement of the package. Gives (refuted, why)."""
    anna = PEOPLE["anna"]
    def new(): return good(call("POST", "websites", {"name": name, "domain": "shop.example"}, anna))["id"]
    def view(w, v, at=None, url="/", **more): return good(send("event", w, v, False, url=url, timestamp=at, **more)[:2])
    hour = int(time.time()) // 3600 * 3600 - 86400; month = int(time.mktime((*time.gmtime()[:2], 1, 0, 0, 0, 0, 0, 0)))
    if name == "new-visitor-each-month":
        w, v = new(), visitor(); a, b, c = (view(w, v, month + x)["sessionId"] for x in (-60, 30, 90)); return a == b or b != c, f"last minute {a[:8]}, first minute {b[:8]}, a minute later {c[:8]}"
    if name == "visit-is-a-clock-hour":
        w, v = new(), visitor(); a, b, c = (view(w, v, hour + x)["visitId"] for x in (300, 3000, 3900)); return a != b or b == c, f"at 05 {a[:8]}, at 50 {b[:8]}, at 05 of the next hour {c[:8]}"
    if name == "robots-are-not-counted":
        w = new(); r = view(w, {**visitor(), "ua": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"}); n = sum(e["website"] == w for e in snapshot()["event"].values())
        return n > 0, f"{n} events, the reply was {r}"
    if name == "bounce":
        w, v = new(), visitor(); view(w, visitor()); view(w, v); view(w, v, name="signup"); r = good(call("GET", f"websites/{w}/stats", None, anna, **FAR))
        return int(r["bounces"]) != 1, f"{r['bounces']} bounces, {r['visits']} visits, {r['pageviews']} views"
    if name == "goals-and-funnels-are-definitions":
        w = new(); view(w, visitor(), url="/pricing"); g = good(call("POST", f"websites/{w}/goals", {"name": "g", "parameters": GOAL}, anna))["id"]
        ask = lambda: int(good(call("GET", f"websites/{w}/goals/{g}/stats", None, anna, **FAR))["num"]); a = ask(); view(w, visitor(), url="/pricing"); b = ask()
        return b != a + 1, f"{a} before, {b} after"
    return None, "nobody wrote this check"

def answer(q):
    if q["do"] == "start":
        setup(); now = int(time.time())
        return {"people": {"member": list(PEOPLE.values()), "guest": [None], "tracked-page": ["page-0", "page-1", "page-2"]}, "platform": "web-app", "shakes": True, "others": OTHERS,
                "values": {"domain": ["shop{n}.example", "localhost", "a.b-{n}.example.org"], "path": ["/", "/pricing", "/docs/a-{n}", "/नमस्ते {n}", "/blog/{n}#top"], "event-name": ["signup", "add to cart {n}", "खरीदें"],
                           "code": CODES + ["wrong"], "slug": SLUGS, "overview": ["yes", "yes", "no"], "events": ["yes", "yes", "no"], "visitor-id": ["visitor 1", "visitor 2", "v{n}@example.test"],
                           "from": [0, now - 86400, now + 86400], "until": [now - 86400, now + 86400, now + 172800]}}   # whole days away, because verify takes moments that are less than two seconds apart as the same
    if q["do"] == "store": return {"store": snapshot()}
    if q["do"] == "shake": shake(random.Random(q["seed"])); return {}
    if q["do"] == "statement": refuted, why = statement(q["name"]); return {"refuted": refuted, "why": why}
    if q["do"] == "step":
        if not_this_step(q, snapshot()): return {"skip": True}
        who, asked = q["who"], q["asked"]; x = do(q["flow"], q["step"], who, asked, q["picked"], random.Random(json.dumps([asked, count])))
    if q["do"] == "other": who, asked, ask = other(q["name"], random.Random(q["seed"]), snapshot()); x = ask()
    if not x: return {"skip": True}
    st, r, g = x; error = r.get("error", r) if isinstance(r, dict) else {}
    return {"who": who, "asked": asked, "done": 200 <= st < 300, "reply": f"{st} {error.get('message') or '' if isinstance(error, dict) else error}",
            "gave": [{"thing": t, "id": i, "holds": h} for t, i, h in g]}

for line in sys.stdin:
    try: reply = answer(json.loads(line))
    except Exception as e: reply = {"error": f"{type(e).__name__}: {e} at {line[:300]}"}
    print(json.dumps(reply, ensure_ascii=False), flush=True)
