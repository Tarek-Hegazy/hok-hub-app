# Bundled data snapshots

Static datasets copied from Supabase so the app works from the very first
launch with no connection. The server stays the source of truth: every slice
replaces/merges its data when a fetch succeeds, and these snapshots are only
the initial value / offline fallback.

Regenerate with the public anon key (same one the app ships):

```bash
URL=https://<project>.supabase.co
KEY=<anon key>
for t in equipment spells talents emblems home_sections; do
  curl -s -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
    "$URL/rest/v1/$t?select=*" -o "src/assets/data/$t.json"
done
curl -s -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
  "$URL/rest/v1/heroes?select=id,name,image_url,full_image_url,role,lane,tier,updated_at" \
  -o src/assets/data/heroes.json
```

Not bundled on purpose: `redeem_codes` (codes expire — a stale snapshot would
show dead codes), hero details/skills/skins (heavy, and skins are online-only).
