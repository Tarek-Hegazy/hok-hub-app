create or replace function public.purchase_profile_cosmetic(
  p_user_id uuid,
  p_item_type text,
  p_item_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item_table text;
  v_owned_table text;
  v_owned_id_column text;
  v_cost numeric;
  v_is_pro boolean;
  v_is_active boolean;
  v_available_until timestamptz;
  v_points numeric;
  v_is_premium boolean;
  v_points_after numeric;
  v_already_owned boolean;
  v_lookup_id text := btrim(coalesce(p_item_id, ''));
begin
  case p_item_type
    when 'background' then
      v_item_table := 'profile_backgrounds';
      v_owned_table := 'user_owned_backgrounds';
      v_owned_id_column := 'background_id';
    when 'color' then
      v_item_table := 'profile_name_colors';
      v_owned_table := 'user_owned_colors';
      v_owned_id_column := 'color_id';
    when 'font' then
      v_item_table := 'profile_name_fonts';
      v_owned_table := 'user_owned_fonts';
      v_owned_id_column := 'font_id';
    when 'border' then
      v_item_table := 'profile_avatar_borders';
      v_owned_table := 'user_owned_borders';
      v_owned_id_column := 'border_id';
    else
      return jsonb_build_object(
        'ok', false,
        'code', 'INVALID_ITEM_TYPE',
        'message', 'نوع العنصر غير صالح',
        'item_type', p_item_type,
        'item_id', p_item_id
      );
  end case;

  if v_lookup_id = '' then
    return jsonb_build_object(
      'ok', false,
      'code', 'ITEM_ID_REQUIRED',
      'message', 'معرّف العنصر فارغ',
      'item_type', p_item_type,
      'item_id', p_item_id,
      'queried_table', format('public.%I', v_item_table)
    );
  end if;

  execute format(
    'select cost, is_pro, is_active, available_until from public.%I where lower(id::text) = lower($1) for share',
    v_item_table
  ) into v_cost, v_is_pro, v_is_active, v_available_until using v_lookup_id;
  if not found then
    return jsonb_build_object(
      'ok', false,
      'code', 'ITEM_NOT_FOUND',
      'message', format('العنصر غير موجود في الجدول %I', v_item_table),
      'item_type', p_item_type,
      'item_id', v_lookup_id,
      'queried_table', format('public.%I', v_item_table)
    );
  end if;
  if not coalesce(v_is_active, false) then
    return jsonb_build_object('ok', false, 'code', 'ITEM_INACTIVE', 'message', 'العنصر غير متاح حالياً لأنه غير مفعّل', 'item_type', p_item_type, 'item_id', v_lookup_id, 'queried_table', format('public.%I', v_item_table));
  end if;
  if v_available_until is not null and v_available_until <= now() then
    return jsonb_build_object('ok', false, 'code', 'ITEM_EXPIRED', 'message', 'انتهت مدة توفر هذا العنصر', 'item_type', p_item_type, 'item_id', v_lookup_id, 'queried_table', format('public.%I', v_item_table));
  end if;
  if v_cost is null or v_cost < 0 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_COST', 'message', 'سعر العنصر غير صالح', 'item_type', p_item_type, 'item_id', v_lookup_id, 'queried_table', format('public.%I', v_item_table));
  end if;

  select points, is_premium into v_points, v_is_premium
  from public.profiles
  where id = p_user_id
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'PROFILE_NOT_FOUND', 'message', 'تعذر العثور على ملف المستخدم');
  end if;

  if coalesce(v_is_pro, false) and not coalesce(v_is_premium, false) then
    return jsonb_build_object('ok', false, 'code', 'PRO_REQUIRED', 'message', 'هذا العنصر حصري لمشتركي Pro فقط');
  end if;
  if coalesce(v_points, 0) < v_cost then
    return jsonb_build_object('ok', false, 'code', 'INSUFFICIENT_POINTS', 'message', 'ليس لديك نقاط كافية');
  end if;

  execute format(
    'select exists (select 1 from public.%I where user_id = $1 and %I::text = $2)',
    v_owned_table, v_owned_id_column
  ) into v_already_owned using p_user_id, v_lookup_id;
  if v_already_owned then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_OWNED', 'message', 'لقد امتلكت هذا العنصر بالفعل');
  end if;

  begin
    update public.profiles
    set points = points - v_cost
    where id = p_user_id and points >= v_cost
    returning points into v_points_after;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'INSUFFICIENT_POINTS', 'message', 'ليس لديك نقاط كافية');
    end if;

    execute format(
      'insert into public.%I (user_id, %I) select $1, id from public.%I where lower(id::text) = lower($2)',
      v_owned_table, v_owned_id_column, v_item_table
    ) using p_user_id, v_lookup_id;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'ALREADY_OWNED', 'message', 'لقد امتلكت هذا العنصر بالفعل');
  end;

  return jsonb_build_object(
    'ok', true,
    'code', 'PURCHASED',
    'item_type', p_item_type,
    'item_id', v_lookup_id,
    'queried_table', format('public.%I', v_item_table),
    'cost', v_cost,
    'points', v_points_after
  );
end;
$$;

revoke all on function public.purchase_profile_cosmetic(uuid, text, text) from public, anon, authenticated;
grant execute on function public.purchase_profile_cosmetic(uuid, text, text) to service_role;
