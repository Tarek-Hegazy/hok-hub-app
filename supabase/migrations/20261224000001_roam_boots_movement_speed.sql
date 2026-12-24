-- 20261224000001_roam_boots_movement_speed.sql
--
-- تصحيح سرعة الحركة في عائلة أحذية التجوال (المعدات 1711/1714 والفروع
-- 1721/1723/1724/1725/1737/1747/1753/1754).
--
-- التطبيق كان فيه +6% للأساس و +10% للفروع، وده غلط: الكتالوج الرسمي
-- (pvp.qq.com item.json) والمصدر العالمي (hokmeta) وست مواقع مرجعية تانية
-- كلها بتقول +5% للأساس و +7.5% للفروع. الفرق مهم لأن حاسبة البيلد بتجمع
-- الأرقام دي.
--
-- UPDATE مش INSERT: بيغيّر قيمة سرعة الحركة بس جوه `attributes` وبيسيب أي
-- إحصاء تاني زي ما هو. آمن يتنفّذ أكتر من مرة (بيتخطى الصف لو القيمة صح).

with target(id, speed) as (
  values
    ('guardian', '+5%'),
    ('crimson_shadow', '+5%'),
    ('guardian_redemption', '+7.5%'),
    ('guardian_starspring', '+7.5%'),
    ('guardian_radiance', '+7.5%'),
    ('guardian_howl', '+7.5%'),
    ('crimson_shadow_redemption', '+7.5%'),
    ('crimson_shadow_starspring', '+7.5%'),
    ('crimson_shadow_radiance', '+7.5%'),
    ('crimson_shadow_howl', '+7.5%')
)
update public.equipment e
set attributes = (
  select jsonb_agg(
    case
      when elem->'name'->>'en' = 'Movement Speed' then jsonb_set(elem, '{value}', to_jsonb(t.speed))
      else elem
    end
    order by ord
  )
  from jsonb_array_elements(e.attributes) with ordinality as x(elem, ord)
)
from target t
where e.id = t.id
  and e.attributes @> '[{"name": {"en": "Movement Speed"}}]'::jsonb
  and exists (
    select 1 from jsonb_array_elements(e.attributes) a
    where a->'name'->>'en' = 'Movement Speed' and a->>'value' is distinct from t.speed
  );
