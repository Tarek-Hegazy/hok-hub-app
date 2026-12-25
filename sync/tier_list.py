#!/usr/bin/env python3
"""قايمة التير لكل مسار من hokstats.

كل مسار ليه صفحته: https://hokstats.gg/tier-list/<lane>/ وفيها JSON-LD
(ItemList) فيه ترتيب الأبطال وتير كل بطل — بنقرا منه ومش بنخمّن.

  python sync/tier_list.py --out public/data/tier-list.json
"""

from __future__ import annotations

import argparse
import json
import os
import re
import urllib.request
from typing import Any, Dict, List, Optional

BASE = "https://hokstats.gg/tier-list/{}/"
LANES = [
    ("clash", "clash-lane", "Clash Lane", "مسار المواجهة"),
    ("jungle", "jungle", "Jungle", "الغابة"),
    ("mid", "mid", "Mid", "المسار الأوسط"),
    ("farm", "farm", "Farm", "مسار المزارع"),
    ("roam", "roam", "Roam", "مسار التجوال"),
]
TIERS = ["S", "A", "B", "C", "D", "F"]


def http_get(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(request, timeout=45).read().decode("utf-8", "replace")


def parse_lane(html_text: str) -> Dict[str, Any]:
    blocks = re.findall(
        r'<script type="application/ld\+json">(.*?)</script>', html_text, re.S
    )
    for block in blocks:
        try:
            data = json.loads(block)
        except json.JSONDecodeError:
            continue
        if isinstance(data, dict) and data.get("@type") == "ItemList":
            heroes: List[Dict[str, Any]] = []
            for item in data.get("itemListElement") or []:
                name = str(item.get("name") or "")
                match = re.match(r"^(.*?)\s*\(Tier\s*([A-Z+])\).*$", name)
                if not match:
                    continue
                heroes.append(
                    {
                        "name_en": match.group(1).strip(),
                        "tier": match.group(2),
                        "slug": str(item.get("url") or "").rstrip("/").split("/")[-1],
                        "position": item.get("position"),
                    }
                )
            return {
                "title": data.get("name") or "",
                "description": data.get("description") or "",
                "heroes": heroes,
            }
    return {"title": "", "description": "", "heroes": []}


def norm(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (value or "").lower()).strip()


def load_hero_ids() -> Dict[str, str]:
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        return {}
    try:
        request = urllib.request.Request(
            f"{url}/rest/v1/heroes?select=id,name",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
        )
        rows = json.loads(urllib.request.urlopen(request, timeout=30).read().decode("utf-8"))
    except Exception:  # noqa: BLE001
        return {}
    out: Dict[str, str] = {}
    for row in rows:
        english = ((row.get("name") or {}).get("en") or "").strip()
        if english:
            out[norm(english)] = str(row["id"])
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description="قايمة التير لكل مسار")
    parser.add_argument("--out", default="public/data/tier-list.json")
    args = parser.parse_args()

    hero_ids = load_hero_ids()
    lanes: List[Dict[str, Any]] = []
    unmatched: List[str] = []
    updated = ""

    for key, slug, name_en, name_ar in LANES:
        page = parse_lane(http_get(BASE.format(slug)))
        by_tier: Dict[str, List[Dict[str, Any]]] = {tier: [] for tier in TIERS}
        for hero in page["heroes"]:
            tier = hero["tier"] if hero["tier"] in by_tier else "F"
            hero_id = hero_ids.get(norm(hero["name_en"]))
            if not hero_id:
                unmatched.append(f"{hero['name_en']} ({key})")
            by_tier[tier].append(
                {
                    "hero_id": hero_id,
                    "name_en": hero["name_en"],
                    "slug": hero["slug"],
                    "position": hero["position"],
                }
            )
        date_match = re.search(r"([A-Z][a-z]+ \d{1,2}, \d{4})", page.get("description") or "")
        if date_match and not updated:
            updated = date_match.group(1)
        lanes.append(
            {
                "key": key,
                "slug": slug,
                "name_en": name_en,
                "name_ar": name_ar,
                "total": len(page["heroes"]),
                "source_url": BASE.format(slug),
                "tiers": [{"tier": tier, "heroes": by_tier[tier]} for tier in TIERS if by_tier[tier]],
            }
        )

    payload = {
        "source": "hokstats.gg/tier-list",
        "source_updated": updated,
        "lanes": lanes,
    }
    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=1)
        handle.write("\n")

    for lane in lanes:
        counts = ", ".join(f"{t['tier']}:{len(t['heroes'])}" for t in lane["tiers"])
        print(f"{lane['key']}: {lane['total']} heroes ({counts})")
    if unmatched:
        print("بدون id:", ", ".join(sorted(set(unmatched))))
    print("wrote", args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
