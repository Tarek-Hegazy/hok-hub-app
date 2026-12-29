import json, urllib.request, concurrent.futures, collections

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

def scan(label, rows, key):
    urls = [r.get(key) for r in rows]
    with concurrent.futures.ThreadPoolExecutor(max_workers=24) as ex:
        res = list(ex.map(check, urls))
    hosts = collections.Counter()
    for u in urls:
        if u and "://" in str(u):
            hosts[str(u).split("/")[2]] += 1
    print(label, "n=", len(urls), "codes=", dict(collections.Counter(res)), "hosts=", dict(hosts))

# patch notes / updates feed
try:
    scan("patch_changes.image", q("select image_url from patch_changes where image_url is not null;"), "image_url")
except Exception as e:
    print("patch_changes err", e)

try:
    scan("carousel_items.image", q("select coalesce(nullif(image_webp_url,''), image_url) u from carousel_items;"), "u")
except Exception as e:
    print("carousel err", e)

# what host do app errors mention?
try:
    rows = q("select count(*) n from app_errors where message ilike '%workers.dev%' or stack ilike '%workers.dev%';")
    print("app_errors mentioning workers.dev:", rows)
except Exception as e:
    print("app_errors err", e)

try:
    rows = q("select left(message,120) m, count(*) n from app_errors group by 1 order by 2 desc limit 8;")
    for r in rows:
        print("ERRTOP", r)
except Exception as e:
    print("app_errors top err", e)
