import { useEffect, useState } from "react";
import { fetchTeamTagsByUser } from "../services/teams";

let cache: Record<string, string> | null = null;
let inflight: Promise<Record<string, string>> | null = null;

export function invalidateTeamTags() {
  cache = null;
  inflight = null;
}

// بيرجع خريطة user_id -> تاج الفريق مرة واحدة ويخزنها للجلسة.
export default function useTeamTags(): Record<string, string> {
  const [tags, setTags] = useState<Record<string, string>>(cache ?? {});
  useEffect(() => {
    if (cache) return;
    let alive = true;
    if (!inflight) inflight = fetchTeamTagsByUser().catch(() => ({} as Record<string, string>));
    void inflight.then((value) => {
      cache = value;
      if (alive) setTags(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  return tags;
}
