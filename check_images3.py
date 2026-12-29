import json, urllib.request, concurrent.futures, collections

TOK = open('/home/sandbox/.vault/supabase-hok-hub-febbe6/password').read().strip()
PROJ = "tyfarmbivssjluzjaubn"

def q(sql):
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{PROJ}/database/query",
        data=json.dumps({"query": sql}).encode(),
        headers={"Authorization": "Bearer " + TOK, "Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read().decode())

def head(url):
    if not url or not str(url).strip():
        return ("EMPTY", "", 0)
    try:
        req = urllib.request.Request(url, method="GET", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=25) as r:
            body = r.read(2048)
            return (str(r.status), r.headers.get("content-type", ""), len(body))
    except urllib.error.HTTPError as e:
        return (str(e.code), e.headers.get("content-type", ""), 0)
    except Exception as e:
        return ("ERR:" + type(e).__name__, "", 0)

def scan(label, rows, key, idkey="id"):
    items = [(r.get(idkey), r.get(key)) for r in rows]
    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as ex:
        results = list(ex.map(lambda p: head(p[1]), items))
    bad = []
    for (rid, url), (code, ctype, size) in zip(items, results):
        ok = code == "200" and "image" in ctype.lower() and size > 500
        if not ok:
            bad.append({"id": rid, "code": code, "type": ctype, "size": size, "url": url})
    print(f"{label}: n={len(items)} bad={len(bad)}")
    for b in bad[:15]:
        print("   ", b)

scan("equipment", q("select id, coalesce(nullif(image_webp_url,''), image_url) u from equipment;"), "u")
scan("heroes", q("select id, coalesce(nullif(image_webp_url,''), image_url) u from heroes;"), "u")
scan("spells", q("select id, coalesce(nullif(image_webp_url,''), image_url) u from spells;"), "u")
scan("emblems", q("select id, coalesce(nullif(icon_webp_url,''), icon_url) u from emblems;"), "u")
