"""The adapter for Excalidraw. It drives real browsers without a window. How to ask for each step, and how to read the store.
It judges nothing. It reads one JSON message for each line, and answers with one line. The messages are in verify/README.md.
Four pages: three browsers with the app, each with its own storage, and one page that uses the npm package."""
import base64, functools, hashlib, http.server, json, os, random, re, struct, sys, threading, time, urllib.parse, zlib
from playwright.sync_api import sync_playwright, TimeoutError as Late
APP, HOST = ["browser-1", "browser-2", "browser-3"], "host-1"
ALL = os.environ.get("ALL") == "1"   # ALL: ask also for what the package cannot say exactly. See "Nearly exact" in evidence.md
KIND = {"stickynote": "sticky-note", "embeddable": "web-embed"}
KEY = {"rectangle": "r", "diamond": "d", "ellipse": "o", "arrow": "a", "line": "l", "freedraw": "p", "text": "t", "frame": "f", "sticky-note": "n"}
page, copies, keys, held, last, alerts, came, asked_bytes = {}, {}, {}, {}, {}, [], [], {}   # last: the shape that the last change of a page deleted
number, touched = 0, None

JS = """
delete window.showOpenFilePicker; delete window.showSaveFilePicker;   // like Firefox: files come and go as downloads and uploads
window.find = () => { const el = document.querySelector('.excalidraw'); if (!el) return null;
  let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber$'))];
  while (f && !(f.stateNode && f.stateNode.scene && f.stateNode.setState)) f = f.return; return f ? f.stateNode : null };
window.pictures = async () => { if (window.api) return Object.values(window.api.getFiles());
  const db = await new Promise((ok, no) => { const r = indexedDB.open('files-db'); r.onupgradeneeded = () => r.result.createObjectStore('files-store'); r.onsuccess = () => ok(r.result); r.onerror = no });
  const all = await new Promise((ok, no) => { const r = db.transaction('files-store').objectStore('files-store').getAll(); r.onsuccess = () => ok(r.result); r.onerror = no }); db.close(); return all };
window.look = async () => { const a = find();
  return { background: a.state.viewBackgroundColor, pictures: await pictures(), shapes: a.scene.getElementsIncludingDeleted().map(e =>
    ({ id: e.id, type: e.type, strokeColor: e.strokeColor, version: e.version, versionNonce: e.versionNonce, index: e.index, seed: e.seed, isDeleted: e.isDeleted, fileId: e.fileId, containerId: e.containerId })) } };
window.settle = async () => { let old = '', end = Date.now() + 5000;
  while (Date.now() < end) { window.dispatchEvent(new Event('blur')); await new Promise(r => setTimeout(r, 25)); const a = find(); if (!a || a.state.isLoading || a.state.newElement) { old = ''; continue }
    const now = JSON.stringify(await look()); if (now === old) return; old = now } };
"""

def start():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory="/site"); handler.func.log_message = lambda *x: None
    threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", 8080), handler).serve_forever, daemon=True).start()
    chromium = sync_playwright().start().chromium.launch(args=["--disable-gpu"])
    for name in APP + [HOST]:
        c = chromium.new_context(viewport={"width": 1280, "height": 900}, service_workers="block"); c.set_default_timeout(5000)
        c.add_init_script(JS); c.route("**/*", outside); p = page[name] = c.new_page()
        p.on("dialog", lambda d: (alerts.append(d.message), d.accept()))
        p.on("filechooser", lambda c: None); p.on("download", lambda d: came.append(d))
        p.goto("http://localhost:8080/" + ("host/" if name == HOST else "")); ready(p)

def ready(p): p.wait_for_function("window.find && find() && !find().state.isLoading", timeout=20000); p.evaluate("settle()")

def outside(route):
    """The JSON store of the shared copies is another product. This stands in for it. All else outside is not there."""
    r = route.request; cors = {"access-control-allow-origin": "*"}
    if r.url.startswith("http://localhost:8080/"): return route.continue_()
    if r.url == "https://json.excalidraw.com/api/v2/post/":
        id = f"copy-{len(copies) + 1}"; copies[id] = r.post_data_buffer; return route.fulfill(status=200, headers=cors, json={"id": id})
    if r.url.startswith("https://json.excalidraw.com/api/v2/"):
        body = copies.get(r.url.rsplit("/", 1)[1]); return route.fulfill(status=200 if body else 404, headers=cors, body=body or b"")
    route.abort()

def holds(e):
    return {"kind": KIND.get(e["type"], e["type"]), "stroke-colour": e["strokeColor"], "version": e["version"], "nonce": e["versionNonce"],
            "order-key": e["index"], "seed": e["seed"], "state": "deleted" if e["isDeleted"] else "live"}

def snapshot():
    s = {"drawing": {}, "shape": {}, "picture": {}, "room": {}, "member": {},
         "shared-copy": {i: {"code": i, "content": hashlib.sha256(b).hexdigest()} for i, b in copies.items()}}
    for name, p in page.items():
        now = p.evaluate("look()"); ids = {e["id"] for e in now["shapes"]}; s["drawing"][name] = {"background": now["background"]}; have = {f["id"] for f in now["pictures"]}
        for f in now["pictures"]:
            s["picture"][f"{name}:{f['id']}"] = {"drawing": name, "bytes": digest(base64.b64decode(f["dataURL"].split(",", 1)[1])), "mime-type": f["mimeType"], "last-used": (f.get("lastRetrieved") or f["created"]) / 1000}
        for e in now["shapes"]:
            s["shape"][f"{name}:{e['id']}"] = {**holds(e), "drawing": name, "picture": f"{name}:{e['fileId']}" if e.get("fileId") in have else None,
                                                "holder": f"{name}:{e['containerId']}" if e.get("containerId") in ids else None}
    return s
def digest(b): h = hashlib.sha256(b).hexdigest(); return asked_bytes.get(h, h)   # the same words as in the request, when the bytes are the same

# -- What goes in and out as a file ------------------------------------------------------------------

def png(n):
    """A small picture that is new for each number."""
    part = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    raw = b"".join(b"\0" + bytes([n % 251, n // 251 % 251, y * 9, 255]) * 40 for y in range(24))
    return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", 40, 24, 8, 6, 0, 0, 0)) + part(b"IDAT", zlib.compress(raw)) + part(b"IEND", b"")

def element(id, type="rectangle", **more):
    return {"id": id, "type": type, "x": 400, "y": 300, "width": 90, "height": 60, "angle": 0, "strokeColor": "#1971c2", "backgroundColor": "transparent", "fillStyle": "solid",
            "strokeWidth": 2, "strokeStyle": "solid", "roughness": 1, "opacity": 100, "groupIds": [], "frameId": None, "roundness": None, "seed": 7, "version": 5, "versionNonce": 11,
            "isDeleted": False, "boundElements": None, "updated": 1, "link": None, "locked": False, **more}

def document(kind, n, p):
    """The bytes of a file that a person opens."""
    if kind == "same": els, files = p.evaluate("find().scene.getNonDeletedElements()"), p.evaluate("find().files")
    else:
        box, words = f"{kind}-{n}-1", f"{kind}-{n}-2"; files = {}   # a box with words in it, and three more
        els = [element(box, boundElements=[{"type": "text", "id": words}]), element(words, "text", containerId=box, text="words", originalText="words", fontSize=20, fontFamily=5, textAlign="center", verticalAlign="middle", x=420, y=318, width=50, height=25, lineHeight=1.25, autoResize=True)]
        els += [element(f"{kind}-{n}-{i}", "ellipse", x=300 + 100 * i) for i in (3, 4, 5)]
        if kind == "empty": els = []
        if kind == "pictures":
            b = png(n + 5000); f = hashlib.sha1(b).hexdigest(); els.append(element(f"{kind}-{n}-6", "image", x=900, fileId=f, status="saved", scale=[1, 1]))
            files[f] = {"id": f, "mimeType": "image/png", "dataURL": "data:image/png;base64," + base64.b64encode(b).decode(), "created": int(time.time() * 1000), "lastRetrieved": int(time.time() * 1000)}
    return b"this is not a drawing" if kind == "broken" else json.dumps({"type": "excalidraw", "version": 2, "source": "verify", "elements": els, "files": files,
        "appState": {"viewBackgroundColor": ["#ffffff", "#fff9db", "#e7f5ff"][n % 3]}}).encode()

def inside(data, form):
    """The drawing that a picture holds, or None."""
    if form == "png":
        at, found = 8, None
        while at < len(data):
            size, name = struct.unpack(">I4s", data[at:at + 8]); body = data[at + 8:at + 8 + size]; at += 12 + size
            if name == b"tEXt" and body.startswith(b"application/vnd.excalidraw+json\0"): found = body.split(b"\0", 1)[1].decode("latin-1")
    else:
        m = re.search(rb"<!-- payload-start -->(.*?)<!-- payload-end -->", data, re.S); found = base64.b64decode(m[1]).decode("latin-1") if m else None
    if not found: return None
    d = json.loads(found); b = d["encoded"].encode("latin-1"); return json.loads(zlib.decompress(b) if d["compressed"] else b)

OPEN = """async ([data, key]) => { const all = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  const split = b => { const v = new DataView(b.buffer, b.byteOffset), out = []; let at = 4; while (at < b.length) { const n = v.getUint32(at); out.push(b.slice(at + 4, at + 4 + n)); at += 4 + n } return out };
  const [, iv, secret] = split(all), k = await crypto.subtle.importKey('jwk', { alg: 'A128GCM', ext: true, k: key, key_ops: ['encrypt', 'decrypt'], kty: 'oct' }, 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, secret);
  const whole = new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  return new TextDecoder().decode(split(whole)[1]) }"""

def given(name, doc):
    """What a file, a picture or a link gives of the store."""
    return [("shape", f"{name}:{e['id']}", holds(e)) for e in doc["elements"]] + [("drawing", name, {"background": doc["appState"].get("viewBackgroundColor")})]

# -- The hands of a person ---------------------------------------------------------------------------

def rest(p):
    """Nothing selected, no dialog, the selection tool. None of this is in the package."""
    p.evaluate("() => { const a = find(); a.setState({ openDialog: null, openPopup: null, openMenu: null, errorMessage: null, selectedElementIds: {}, selectedGroupIds: {}, editingGroupId: null, activeEmbeddable: null }); a.setActiveTool({ type: 'selection' }) }")
    for _ in range(5):
        if p.locator(".Modal").count(): p.locator(".Modal__content").last.focus(); p.keyboard.press("Escape"); p.wait_for_timeout(20)
    p.evaluate("find().focusContainer()")
def dialogs(): return {n: p.evaluate("[find() && find().state.editingTextElement?.type, document.activeElement.className, ...[...document.querySelectorAll('.Modal, .excalidraw-wysiwyg')].map(x => x.innerText.slice(0, 200))]") for n, p in page.items()}
def error(p): return p.evaluate("find().state.errorMessage") or ""
def select(p, id):
    rest(p); p.evaluate("id => find().setState({ selectedElementIds: { [id]: true } })", id); p.wait_for_timeout(20)
    return p.evaluate("() => find().scene.getSelectedElements(find().state).length") > 0
def colour(p, value, which="elementStroke"):
    """Types a colour into the panel. False when the panel has no such colour now."""
    b = p.locator(f'[data-openpopup="{which}"]')
    if not b.count(): return False
    b.first.click(); p.locator(".color-picker-input").fill(value.lstrip("#")); ok = p.locator(".color-picker-input").get_attribute("aria-invalid") != "true"
    p.evaluate("find().setState({ openPopup: null })"); p.wait_for_timeout(20); return ok
def drag(p, rng, much=True):
    x, y = rng.randrange(300, 1050), rng.randrange(120, 700); p.mouse.move(x, y); p.mouse.down()
    if much: p.mouse.move(x + 50, y + 30); p.mouse.move(x + rng.randrange(70, 160), y + rng.randrange(50, 120))
    p.mouse.up()

def draw(p, kind, stroke, rng):
    rest(p)
    if kind == "web-embed": p.evaluate("find().setActiveTool({ type: 'embeddable' })")
    else: p.keyboard.press(KEY[kind])
    p.wait_for_timeout(20)
    if stroke and not colour(p, stroke): why = "no such colour here"
    else: why = ""
    drag(p, rng, kind != "text")
    if kind in ("text", "sticky-note"): p.keyboard.type("words"); p.keyboard.press("Escape")
    p.keyboard.press("Escape"); return why

def place(p, data, name, mime):
    rest(p)
    with p.expect_file_chooser() as c: p.keyboard.press("9")
    c.value.set_files({"name": name, "mimeType": mime, "buffer": data})

def open_file(p, data, name="a.excalidraw", mime="application/json"):
    rest(p); full = p.evaluate("find().scene.getNonDeletedElements().length") > 0
    with p.expect_file_chooser() as c:
        p.keyboard.press("Control+o")
        if full: p.locator(".OverwriteConfirm__Description button").click()
    before = p.evaluate("window.was = find().scene.getSceneNonce()"); c.value.set_files({"name": name, "mimeType": mime, "buffer": data})
    try: p.wait_for_function("find().state.errorMessage || find().scene.getSceneNonce() !== window.was", timeout=2500)
    except Late: pass
    return error(p)

def download(p, act):
    came.clear(); act(); end = time.time() + 5
    while not came:
        if error(p) or time.time() > end: raise Late("no file came")
        p.wait_for_timeout(10)
    with open(came[0].path(), "rb") as f: return f.read()

def export(p, form, whole):
    rest(p); p.keyboard.press("Control+Shift+E"); p.locator(".ImageExportModal").wait_for()
    p.locator(f'input[name=exportFileType][value={form}], .ImageExportModal__types [aria-label="{form.upper()}"]').first.click(force=True)
    if p.locator("[name=exportEmbedSwitch]").is_checked() != whole: p.locator("[name=exportEmbedSwitch]").click(force=True)
    return download(p, lambda: p.locator(f'.ImageExportModal__buttons [aria-label="Export to {form.upper()}"]').click())

def already(p, code):
    """Does the drawing hold a shape of this copy? Then the shape stays, with the same id, and the package says "removed and created"."""
    return not ALL and bool(held.get(code, set()) & {e["id"] for e in p.evaluate("look()")["shapes"]})

def open_link(p, code):
    rest(p); full = p.evaluate("find().scene.getNonDeletedElements().length") > 0; alerts.clear()
    p.evaluate("h => { location.hash = h }", f"json={code},{keys.get(code, 'A' * 22)}")
    if full: p.locator(".OverwriteConfirm__Description button").click()
    p.wait_for_function("!location.hash && !find().state.isLoading"); return alerts[0] if alerts else ""

def do(flow, step, who, a, b, rng):
    """Asks the build for one step. Gives: done, the reply, and what the reply gave of the store. None: it did not ask."""
    global number, touched; number += 1
    if flow.endswith("-a-room"): return None   # rooms need the collaboration server and Firestore, which are other products
    if not b: return None   # there is nothing to pick yet
    name = who if who in page else (b.get("drawing") or b.get("shape", "").split(":")[0]); p = page[name]; id = b.get("shape", "").split(":")[-1]; touched = p
    old, last[name] = last.get(name), None
    if flow == "draw-a-shape":
        if a["kind"] in ("image", "frame"): last[name] = old; return None   # these tools ask for no colour, and have flows of their own
        if a["kind"] == "sticky-note" and a["stroke-colour"] == "transparent" and not ALL: last[name] = old; return None   # the words of a note always have a colour
        why = draw(p, a["kind"], a["stroke-colour"], rng); return not error(p), why or error(p), []
    if flow == "draw-a-frame": draw(p, "frame", None, rng); return not error(p), error(p), []
    if flow == "place-the-same-picture-again":
        f = {f"{name}:{f['id']}": f for f in p.evaluate("pictures()")}.get(b.get("picture"))
        if not f: last[name] = old; return None   # it is in another browser
        place(p, base64.b64decode(f["dataURL"].split(",", 1)[1]), "a", f["mimeType"]); p.wait_for_timeout(60); return not error(p), error(p), []
    if flow == "place-a-picture":
        if " " not in a["bytes"]: last[name] = old; return None   # the bytes of a picture that came with a file
        kind, raw = a["bytes"].split()[0], picture(a["bytes"])
        if hashlib.sha1(raw).hexdigest() in {f["id"] for f in p.evaluate("pictures()")}: last[name] = old; return None   # that is place-the-same-picture-again
        asked_bytes[hashlib.sha256(raw).hexdigest()] = a["bytes"]
        place(p, raw, "a." + kind, "image/svg+xml" if kind == "svg" else "image/png"); p.wait_for_timeout(60); return not error(p), error(p), []
    if flow == "load-the-app-again":
        if name == HOST: last[name] = old; return None   # that page keeps nothing
        p.reload(); ready(p); return True, "", []
    if flow in ("clear-the-canvas", "change-the-background"):
        rest(p); p.evaluate("find().setState({ openMenu: 'canvas' })"); p.locator(".dropdown-menu").first.wait_for()
        if flow == "change-the-background": ok = colour(p, a["background"], "canvasBackground"); return ok, "", []
        p.get_by_test_id("clear-canvas-button").click(); p.locator(".confirm-dialog button").last.click(); return True, "", []
    if flow == "delete-all-shapes": rest(p); p.keyboard.press("Control+a"); p.keyboard.press("Delete"); return True, "", []
    if flow == "change-a-shape":
        if not select(p, id): return False, "it cannot be selected", []
        ok = colour(p, a["stroke-colour"]); return ok, "" if ok else "no such colour here", []
    if step == "delete":
        if not select(p, id): return False, "it cannot be selected", []
        before = [e for e in p.evaluate("look()")["shapes"] if e["containerId"] == id and e["isDeleted"]]
        p.keyboard.press("Delete"); last[name] = None if before and not ALL else id   # undo does not bring back words that were deleted earlier
        return True, "", []
    if step == "undo":
        if old != id: last[name] = old; return None   # undo is for the last change only
        rest(p); p.keyboard.press("Control+z"); return True, "", []
    if flow == "save-to-a-file":
        rest(p); last[name] = old; return True, "", given(name, json.loads(download(p, lambda: p.keyboard.press("Control+Shift+S"))))
    if flow == "open-a-file": kind, n = a["document"].split(); why = open_file(p, document(kind, int(n), p)); return not why, why, []
    if flow == "export-a-picture":
        last[name] = old; whole = a["with-drawing-inside"] == "yes"
        try: doc = inside(export(p, a["form"], whole), a["form"])
        except Late: return False, error(p) or "no picture came", []
        return None if doc is None and not whole else (True, "", given(name, doc) if doc else [])   # without the drawing inside, the shapes are only pixels or lines
    if flow == "share-by-link":
        last[name] = old
        if name == HOST or len(copies) >= 8 or p.evaluate("find().scene.getNonDeletedElements().some(e => e.type === 'image')"): return None   # pictures go to Firebase
        rest(p); p.locator(".collab-button").first.click(); p.get_by_label("Export to Link").click()
        try: p.wait_for_function("() => [...document.querySelectorAll('input')].some(i => i.value.includes('#json=')) || find().state.errorMessage || [...document.querySelectorAll('.Modal h2')].some(h => h.innerText.startsWith('Error'))", timeout=4000)
        except Late: pass
        link = p.evaluate("() => ([...document.querySelectorAll('input')].find(i => i.value.includes('#json=')) || {}).value"); p.keyboard.press("Escape")
        if not link: return False, "no link came", []
        code, key = link.split("#json=")[1].split(","); keys[code] = key
        doc = json.loads(p.evaluate(OPEN, [base64.b64encode(copies[code]).decode(), key])); held[code] = {e["id"] for e in doc["elements"]}; return True, "", given(name, doc)
    if flow == "open-a-shared-link":
        if name == HOST or (a["code"] in copies and a["code"] != b.get("shared-copy")) or already(p, a["code"]): last[name] = old; return None   # the link names the copy
        why = open_link(p, a["code"]); return not why, why, []
    if flow == "set-the-scene":
        if b["drawing"] != HOST: last[name] = old; return None
        els = [element(f"set-{number}-{i}", rng.choice(["rectangle", "ellipse", "diamond"]), x=300 + 120 * i) for i in range(rng.randrange(4))]
        page[HOST].evaluate("([els, same]) => api.updateScene({ elements: [...(same ? api.getSceneElements() : []), ...els], captureUpdate: 'IMMEDIATELY' })", [els, ALL]); return True, "", []
    if flow.startswith("read-the"):
        last[name] = old
        if b["drawing"] != HOST: return None
        if step == "read-live": way = rng.choice(["api.getSceneElements()", "JSON.parse(serializeAsJSON(api.getSceneElements(), api.getAppState(), {}, 'local')).elements"])
        else: way = rng.choice(["api.getSceneElementsIncludingDeleted()", "window.last"])
        return True, way, given(HOST, p.evaluate(f"() => ({{ elements: {way} || [], appState: api.getAppState() && {{ viewBackgroundColor: api.getAppState().viewBackgroundColor }} }})"))
    return None

def picture(text):
    kind, n = text.split(); n = int(n)
    return png(n) if kind == "png" else f'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="24"><rect width="{n % 40}" height="{n}"/></svg>'.encode()

def other(name, rng):
    """The same requests in another way, where the package must find the step that explains the change."""
    global touched; at = rng.choice(list(page)); p = touched = page[at]; old, last[at] = last.get(at), None
    if name == "load the page again":
        if at == HOST: return {}, None
        p.reload(); ready(p); return {}, (True, "", [])
    if name == "open the link of a shared copy":
        if at == HOST or not copies: return {}, None
        c = rng.choice(list(copies))
        if already(p, c): last[at] = old; return {}, None
        why = open_link(p, c); return {"code": c}, (not why, why, [])
    if name == "undo a delete":
        if not old: last[at] = old; return {}, None
        rest(p); p.keyboard.press("Control+z"); return {}, (True, "", [])
    if name == "redo a delete":
        gone = [e["id"] for e in p.evaluate("look()")["shapes"] if not e["isDeleted"]]
        if not gone: return {}, None
        select(p, gone[0]); p.keyboard.press("Delete"); p.evaluate("settle()"); p.keyboard.press("Control+z"); p.evaluate("settle()"); p.keyboard.press("Control+Shift+z"); return {}, (True, "", [])

def statement(name):
    """Tries a statement of the package. Gives (refuted, why)."""
    if name == "a-small-png-keeps-its-bytes":
        p = page[APP[1]]; raw = png(20000); place(p, raw, "a.png", "image/png"); p.wait_for_timeout(100); p.evaluate("settle()")
        have = [base64.b64decode(f["dataURL"].split(",", 1)[1]) for f in p.evaluate("pictures()")]; return raw not in have, "the same bytes are not in the store"
    if name == "the-picture-opens-again":
        p, bad = page[APP[0]], []
        for form in "png", "svg":
            open_file(p, json.dumps({"type": "excalidraw", "version": 2, "elements": [element(f"ten-{form}-{i}", x=300 + 60 * i, strokeColor=f"#0000{i:02}") for i in range(10)], "appState": {}, "files": {}}).encode()); p.evaluate("settle()")
            shown = export(p, form, True); open_file(p, json.dumps({"type": "excalidraw", "version": 2, "elements": [], "appState": {}, "files": {}}).encode()); p.evaluate("settle()")
            why = open_file(p, shown, "a." + form, "image/png" if form == "png" else "image/svg+xml"); p.evaluate("settle()"); now = {e["id"]: e for e in p.evaluate("look()")["shapes"] if not e["isDeleted"]}
            for i in range(10):
                e = f"ten-{form}-{i}"
                if e not in now or now[e]["strokeColor"] != f"#0000{i:02}" or not select(p, e) or not colour(p, "#e03131"): bad.append(e)
            if why: bad.append(why)
        return bool(bad), f"lost, changed or not editable: {bad}"
    return None, "this needs the collaboration server"

def answer(q):
    if q["do"] == "start":
        start(); return {"people": {"drawer": [None], "host-app": [HOST]}, "platform": "drawing-board",
            "values": {"stroke-colour": ["#e03131", "#2f9e44", "#1971c2", "#f08c00", "#abc", "red"], "background": ["#ffffff", "#ffec99", "#a5d8ff"], "bytes": ["png {n}", "png {n}", "png {n}", "svg {n}", "png 1"],
                       "document": ["shapes {n}", "shapes {n}", "pictures {n}", "empty {n}", "broken {n}"] + ["same {n}"] * ALL, "code": [f"copy-{i}" for i in range(1, 7)] + ["nothing-here"]},
            "others": ["load the page again", "load the page again", "open the link of a shared copy", "undo a delete", "redo a delete"]}
    if q["do"] == "store": return {"store": snapshot()}
    if q["do"] == "statement": refuted, why = statement(q["name"]); return {"refuted": refuted, "why": why}
    if q["do"] == "step":
        a = dict(q["asked"]); who = q["who"]; out = do(q["flow"], q["step"], who, a, q["picked"], random.Random(json.dumps(q, sort_keys=True)))
    if q["do"] == "other": who = None; a, out = other(q["name"], random.Random(q["seed"]))
    if out is None: return {"skip": True}
    touched.evaluate("settle()")
    return {"who": who, "asked": a, "done": out[0], "reply": out[1], "gave": [{"thing": t, "id": i, "holds": h} for t, i, h in out[2]]}

for line in sys.stdin:
    try: reply = answer(json.loads(line))
    except Exception as e: reply = {"error": f"{type(e).__name__}: {str(e)[:300]} at {line[:300]} with {dialogs()}"}
    print(json.dumps(reply, ensure_ascii=False), flush=True)
