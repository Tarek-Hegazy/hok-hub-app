-- عدادات المشاهدات: إرسال واحد في اليوم بدل طلب كتابة لكل فتحة شاشة.
--
-- التطبيق بيجمع العدادات على الجهاز وبيبعت الفروق في طلب واحد مع طلب
-- «في جديد؟» اليومي. الدالة دي بتضيف الفروق على العدادات الموجودة، ومحدش
-- بيقدر يكتب رقم مطلق — الزيادة بس، وبحد أقصى لكل مفتاح.

create or replace function public.flush_view_counters(p_counts jsonb)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  k text;
  v integer;
  applied integer := 0;
begin
  if p_counts is null or jsonb_typeof(p_counts) <> 'object' then
    return 0;
  end if;

  for k, v in
    select e.key, (e.value)::text::integer from jsonb_each(p_counts) e
  loop
    -- مفتاح معقول بس: حروف صغيرة/أرقام/شرطة سفلية، وأقصى ٨٠ حرف.
    if k is null or length(k) = 0 or length(k) > 80 or k !~ '^[a-z0-9_:-]+$' then
      continue;
    end if;
    if v is null or v <= 0 or v > 100000 then
      continue;
    end if;

    insert into public.section_views (section_key, view_count)
    values (k, v)
    on conflict (section_key)
    do update set view_count = public.section_views.view_count + excluded.view_count;

    applied := applied + 1;
  end loop;

  return applied;
end;
$function$;

revoke all on function public.flush_view_counters(jsonb) from public;
grant execute on function public.flush_view_counters(jsonb) to anon, authenticated;
