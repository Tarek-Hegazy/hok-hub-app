ALTER TABLE public.live_tournament
  ADD COLUMN IF NOT EXISTS scheduled_start_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS ended_at timestamp with time zone;

CREATE TABLE IF NOT EXISTS public.live_tournament_push_state (
  video_id text NOT NULL,
  phase text NOT NULL CHECK (phase IN ('upcoming', 'live')),
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent')),
  claimed_at timestamp with time zone NOT NULL DEFAULT now(),
  sent_at timestamp with time zone,
  PRIMARY KEY (video_id, phase)
);

ALTER TABLE public.live_tournament_push_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.live_tournament_push_state FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.live_tournament_push_state TO service_role;

CREATE OR REPLACE FUNCTION public.claim_live_tournament_push(p_video_id text, p_phase text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
begin
  if p_video_id is null or p_video_id = '' or p_phase not in ('upcoming', 'live') then
    raise exception 'INVALID_LIVE_TOURNAMENT_PUSH_KEY';
  end if;

  insert into public.live_tournament_push_state (video_id, phase)
  values (p_video_id, p_phase)
  on conflict (video_id, phase) do nothing;

  return found;
end;
$function$;

CREATE OR REPLACE FUNCTION public.complete_live_tournament_push(
  p_video_id text,
  p_phase text,
  p_succeeded boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
begin
  if p_succeeded then
    update public.live_tournament_push_state
       set status = 'sent', sent_at = now()
     where video_id = p_video_id and phase = p_phase and status = 'sending';
    if not found then raise exception 'LIVE_TOURNAMENT_PUSH_CLAIM_NOT_FOUND'; end if;
  else
    delete from public.live_tournament_push_state
     where video_id = p_video_id and phase = p_phase and status = 'sending';
  end if;
end;
$function$;

REVOKE ALL ON FUNCTION public.claim_live_tournament_push(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_live_tournament_push(text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_live_tournament_push(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_live_tournament_push(text, text, boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.live_poll_collect()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'net'
AS $function$
declare
  v_req bigint;
  v_status int;
  v_body text;
  v_live boolean;
  v_vid text;
  v_title text;
  v_start timestamptz;
  v_end timestamptz;
  v_m text[];
begin
  select request_id into v_req from public.live_poll_state where id = 1;
  if v_req is null then return; end if;

  select status_code, content into v_status, v_body
  from net._http_response where id = v_req;

  if v_status is distinct from 200
     or v_body is null
     or length(v_body) < 5000
     or position('UCCnw4azkSll4DeyUmUet-1A' in v_body) = 0 then
    update public.live_tournament set last_checked_at = now() where id = 1;
    return;
  end if;

  -- YouTube marks scheduled broadcasts as isLiveBroadcast=true. isLiveNow is
  -- the current playback status; neither field replaces the event timestamps.
  v_live := position('"isLiveNow":true' in v_body) > 0;

  v_m := regexp_match(v_body, '"videoId":"([A-Za-z0-9_-]{11})"');
  if v_m is not null then v_vid := v_m[1]; end if;

  v_m := regexp_match(v_body, '"playerOverlayVideoDetailsRenderer":\{"title":\{"simpleText":"((?:[^"\\]|\\.)*)"');
  if v_m is null then
    v_m := regexp_match(v_body, '"videoDetails":\{"videoId":"[A-Za-z0-9_-]{11}","title":"((?:[^"\\]|\\.)*)"');
  end if;
  if v_m is not null then
    v_title := replace(replace(replace(v_m[1], '\"', '"'), '\/', '/'), '\\', '\');
  end if;

  v_m := regexp_match(v_body, '"liveBroadcastDetails":\{"isLiveNow":(?:true|false),"startTimestamp":"([^" ]+)"');
  if v_m is null then
    v_m := regexp_match(v_body, '"startTimestamp":"([^" ]+)"');
  end if;
  if v_m is not null then
    if v_m[1] ~ '^[0-9]+$' then
      v_start := to_timestamp(v_m[1]::double precision);
    else
      v_start := v_m[1]::timestamptz;
    end if;
  end if;

  -- Upcoming event pages expose scheduledStartTime as Unix seconds. It is the
  -- fallback when liveBroadcastDetails.startTimestamp is absent.
  if v_start is null then
    v_m := regexp_match(v_body, '"scheduledStartTime":"([0-9]+)"');
    if v_m is not null then v_start := to_timestamp(v_m[1]::double precision); end if;
  end if;

  v_m := regexp_match(v_body, '"endTimestamp":"([^" ]+)"');
  if v_m is not null then
    if v_m[1] ~ '^[0-9]+$' then
      v_end := to_timestamp(v_m[1]::double precision);
    else
      v_end := v_m[1]::timestamptz;
    end if;
  end if;

  if v_vid is null or v_start is null then
    update public.live_tournament set last_checked_at = now() where id = 1;
    return;
  end if;

  update public.live_tournament
     set is_live = v_live,
         video_id = v_vid,
         title = v_title,
         scheduled_start_at = v_start,
         ended_at = v_end,
         started_at = case when v_live then v_start else null end,
         last_checked_at = now(),
         updated_at = now()
   where id = 1;
end;
$function$;
