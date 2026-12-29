import json, os, urllib.request, concurrent.futures, collections

TOK = open('/home/sandbox/.vault/supabase-hok-hub-febbe6/password').read().strip()
PROJ = "tyfarmbivssjluzjaubn"

def q(sql):
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{PROJ}/database/query",
        data=json.dumps({"query": sql}).encode(),
        headers={"Authorization": "Bearer " + TOK, "Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read().decode())

def check(url):
    if not url or not str(url).strip():
        return "EMPTY"
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return str(r.status)
    except urllib.error.HTTPError as e:
        return str(e.code)
    except Exception as e:
        return "ERR:" + type(e).__name__

groups = {
    "heroes (head, effective)": q("select coalesce(nullif(image_webp_url,''), image_url) u from heroes;"),
    "heroes (head, original)": q("select image_url u from heroes;"),
    "heroes (full, effective)": q("select coalesce(nullif(full_image_webp_url,''), full_image_url) u from heroes;"),
    "equipment (effective)": q("select coalesce(nullif(image_webp_url,''), image_url) u from equipment;"),
    "equipment (original)": q("select image_url u from equipment;"),
    "spells (effective)": q("select coalesce(nullif(image_webp_url,''), image_url) u from spells;"),
    "emblems (effective)": q("select coalesce(nullif(icon_webp_url,''), icon_url) u from emblems;"),
}

out = {}
for label, rows in groups.items():
    urls = [r.get("u") for r in rows]
    with concurrent.futures.ThreadPoolExecutor(max_workers=24) as ex:
        results = list(ex.map(check, urls))
    counts = collections.Counter(results)
    hosts = collections.Counter()
    for u in urls:
        if u:
            try:
                hosts[u.split("/")[2]] += 1
            except Exception:
                pass
    out[label] = {"n": len(urls), "codes": dict(counts), "hosts": dict(hosts)}

print(json.dumps(out, ensure_ascii=False, indent=1))
