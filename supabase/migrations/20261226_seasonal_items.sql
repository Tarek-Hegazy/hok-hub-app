-- 20261226_seasonal_items.sql
--
-- المعدات الموسمية (أول واحدة: «النصل الزئبقي» — موسم 17 «بلا قيود»).
--
-- المعدة صف واحد في equipment: الست نسخ حسب فئة البطل جواها في season_variants،
-- وشاشة التفاصيل بتعرض مفتاح فئات يبدّل الإحصاءات والوصفة ونص تأثير الألتميت.
--
-- الظهور بيتقرر من البيانات: الصف بيختفي لوحده لما season_ends_at يعدّي، أو لما
-- app_settings.active_season يبقى موسم تاني. مفيش خطوة يدوية لكل صف.

alter table public.equipment add column if not exists season_key text;
alter table public.equipment add column if not exists season_name_ar text;
alter table public.equipment add column if not exists season_name_en text;
alter table public.equipment add column if not exists season_ends_at timestamptz;
alter table public.equipment add column if not exists season_ends_provisional boolean not null default false;
alter table public.equipment add column if not exists item_family text;
alter table public.equipment add column if not exists variant_role text;
alter table public.equipment add column if not exists season_variants jsonb;

comment on column public.equipment.season_key is 'مفتاح الموسم (S17) — المعدة الموسمية بس. فاضي = معدة عادية.';
comment on column public.equipment.season_ends_at is 'تاريخ انتهاء الموسم.';
comment on column public.equipment.season_ends_provisional is 'true = التاريخ تقديري من مصادر ثانوية، مش منشور رسميًا.';
comment on column public.equipment.season_variants is 'نسخ المعدة حسب فئة البطل: role / role_ar / attributes / recipe / ultimate_ar / ultimate_en.';

create index if not exists equipment_item_family_idx
  on public.equipment (item_family) where item_family is not null;

alter table public.community_events add column if not exists link_destination text;

insert into public.app_settings (key, value, updated_at)
values ('active_season', 'S17', now())
on conflict (key) do update set value = excluded.value, updated_at = now();

insert into public.equipment
  (id, name, cost, attributes, passives, story, short_description, image_url, category, recipe, tags,
   item_level, build_priority, recommended_roles, is_visible, season_key, season_name_ar,
   season_name_en, season_ends_at, season_ends_provisional, item_family, patch_version,
   season_variants)
values
  ($t$formless_artifact$t$, $j${"ar": "النصل الزئبقي", "en": "Formless Artifact"}$j$, 2040, $j$[{"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+900"}, {"name": {"ar": "دفاع جسدي", "en": "Physical Defense"}, "value": "+150"}, {"name": {"ar": "دفاع سحري", "en": "Magical Defense"}, "value": "+150"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+7.5%"}]$j$, $j$[{"name": {"ar": "تأثير المعدات", "en": "Equipment Effect"}, "description": {"ar": "تتكيف إحصاءات المعدات ديناميكيًا بناءً على فئة البطل. يؤدي استخدام المهارة الخارقة إلى تفعيل تأثير كامن متكيف للمعدات مع فترة تهدئة مدتها 20 ثانية.", "en": "Equipment stats adapt dynamically based on the hero's class. Using Ultimate triggers an adaptive equipment passive effect with a 20s cooldown."}}, {"name": {"ar": "بعد استخدام المهارة الخارقة", "en": "After Ultimate"}, "description": {"ar": "بعد استخدام المهارة الخارقة، يستدعي عاصفة ثلجية لمدة 5 ث تُلحق ضررًا سحريًا بالأعداء القريبين وتُبطئهم.", "en": "After using Ultimate, summons a blizzard for 5s that deals magical damage to nearby enemies and slows them."}}]$j$, $j${"ar": "سلاح من عصر الخارقين ظهر خلال كارثة الوادي، ويمكنه محاكاة تشكيل تدفق البطل وإطلاق القوة المقابلة. بعد أن استخدمه رجال الشرطة في الأصل لتعزيز أنفسهم في القتال، يحمله الآن أبطال الوادي.", "en": "A weapon from the age of the superbeings, awakened during the Gorge Cataclysm. It can mirror the form of a hero's Flow and project the corresponding power. Originally used by enforcers to enhance themselves in combat, it is now wielded by the heroes of the Gorge."}$j$, $t$معدة موسمية من موسم 17: إحصاءاتها وتأثيرها بيتغيّروا حسب فئة البطل، والتأثير بيشتغل بعد المهارة الخارقة. متاحة لحد نهاية الموسم بس.$t$, $t$https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/community-posts/items/formless_artifact.png$t$, $j$[{"ar": "موسمي", "en": "Seasonal"}]$j$, $j$[{"item_id": "frosthold_targe", "quantity": 1}, {"item_id": "clandestine_cape", "quantity": 1}]$j$, $j$["موسمي", "موسم 17", "معدة موسمية", "معدة متكيفة"]$j$, $t$3$t$, 1, $j$["tank", "fighter", "assassin", "mage", "marksman", "support"]$j$, false, $t$S17$t$, $t$موسم 17 — بلا قيود$t$, $t$Season 17 — Unbound$t$, $t$2027-02-12T00:00:00+02:00$t$, true, $t$formless_artifact$t$, $t$S17$t$, $j$[{"role": "tank", "role_ar": "مدافع / دعم مدافع", "attributes": [{"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+900"}, {"name": {"ar": "دفاع جسدي", "en": "Physical Defense"}, "value": "+150"}, {"name": {"ar": "دفاع سحري", "en": "Magical Defense"}, "value": "+150"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+7.5%"}], "recipe": [{"item_id": "frosthold_targe", "quantity": 1}, {"item_id": "clandestine_cape", "quantity": 1}], "ultimate_ar": "بعد استخدام المهارة الخارقة، يستدعي عاصفة ثلجية لمدة 5 ث تُلحق ضررًا سحريًا بالأعداء القريبين وتُبطئهم.", "ultimate_en": "After using Ultimate, summons a blizzard for 5s that deals magical damage to nearby enemies and slows them."}, {"role": "fighter", "role_ar": "مقاتل", "attributes": [{"name": {"ar": "هجوم جسدي", "en": "Physical Attack"}, "value": "+100"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+7.5%"}, {"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+600"}], "recipe": [{"item_id": "storm_sword", "quantity": 1}, {"item_id": "cuirass_of_swiftness", "quantity": 1}], "ultimate_ar": "بعد استخدام المهارة الخارقة، تستعيد الصحة وتزيد الهجوم، مع منح استعادة صحة إضافية بمرور الوقت وهجوم إضافي لمدة 5 ث لكل بطل عدو قريب.", "ultimate_en": "After using Ultimate, recovers Health and increases attack, while granting additional Health recovery over time and extra attack for 5s for each enemy hero nearby."}, {"role": "assassin", "role_ar": "قاتل", "attributes": [{"name": {"ar": "هجوم جسدي", "en": "Physical Attack"}, "value": "+135"}, {"name": {"ar": "سرعة الحركة", "en": "Movement Speed"}, "value": "+7.5%"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+7.5%"}], "recipe": [{"item_id": "meteor", "quantity": 1}, {"item_id": "lance_of_swiftness", "quantity": 1}], "ultimate_ar": "بعد استخدام المهارة الخارقة، يتم اكتساب تقليل فترة التهدئة ومكافأة سرعة الحركة فورًا لمدة 5 ثوانٍ. يُعاد تعيينها بعد هزيمة بطل أو المساعدة في هزيمته.", "ultimate_en": "After using Ultimate, immediately gains Cooldown Reduction and a Movement Speed bonus for 5s. Resets after defeating a hero or assisting."}, {"role": "mage", "role_ar": "ساحر", "attributes": [{"name": {"ar": "هجوم سحري", "en": "Magical Attack"}, "value": "+160"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+10%"}, {"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+700"}], "recipe": [{"item_id": "sage_s_codex", "quantity": 1}, {"item_id": "nebulon_wood", "quantity": 1}], "ultimate_ar": "بعد استخدام المهارة الخارقة، يتم اكتساب دفعة فورية لتقليل فترة التهدئة، يتبعها تقليل متواصل لفترة التهدئة لمدة 5 ثوانٍ.", "ultimate_en": "After using Ultimate, gains an instant Cooldown Reduction burst followed by continuous Cooldown Reduction for 5s."}, {"role": "marksman", "role_ar": "قناص", "attributes": [{"name": {"ar": "هجوم جسدي", "en": "Physical Attack"}, "value": "+40"}, {"name": {"ar": "معدل الضربة الحرجة", "en": "Critical Rate"}, "value": "+20%"}, {"name": {"ar": "سرعة الهجوم", "en": "Attack Speed"}, "value": "+20%"}, {"name": {"ar": "سرقة الحياة الجسدية", "en": "Physical Lifesteal"}, "value": "+15%"}], "recipe": [{"item_id": "bloodsoul", "quantity": 1}, {"item_id": "cloud_piercer", "quantity": 1}], "ultimate_ar": "بعد استخدام المهارة الخارقة، يكتسب مكافأة لسرعة الهجوم لمدة 5 ث ويستدعي 15 سيفًا طائرًا حول البطل لمهاجمة أهداف العدو القريبة.", "ultimate_en": "After using Ultimate, gains bonus Attack Speed for 5s and summons 15 Flying Swords around the hero to attack nearby enemy targets."}, {"role": "mage_support", "role_ar": "دعم ساحر", "attributes": [{"name": {"ar": "هجوم سحري", "en": "Magical Attack"}, "value": "+100"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+10%"}, {"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+1000"}], "recipe": [{"item_id": "nebulon_wood", "quantity": 1}, {"item_id": "cuirass_of_swiftness", "quantity": 1}], "ultimate_ar": "بعد استخدام المهارة الخارقة، تستعيد الصحة والمانا لزملاء الفريق القريبين 3 مرات.", "ultimate_en": "After using Ultimate, restores Health and Mana to nearby teammates 3 times."}]$j$)
on conflict (id) do update set
  name = excluded.name, cost = excluded.cost, attributes = excluded.attributes,
  passives = excluded.passives, story = excluded.story,
  short_description = excluded.short_description, image_url = excluded.image_url,
  category = excluded.category,
  recipe = excluded.recipe, tags = excluded.tags, item_level = excluded.item_level,
  build_priority = excluded.build_priority, recommended_roles = excluded.recommended_roles,
  season_key = excluded.season_key, season_name_ar = excluded.season_name_ar,
  season_name_en = excluded.season_name_en, season_ends_at = excluded.season_ends_at,
  season_ends_provisional = excluded.season_ends_provisional,
  item_family = excluded.item_family, patch_version = excluded.patch_version,
  season_variants = excluded.season_variants, updated_at = now();

-- شريحة الكاروسيل والبوست بيوجهوا على نفس المعدة الواحدة.
insert into public.carousel_items
  (id, title, subtitle, image_url, action_type, action_value, badge_text, button_text,
   priority, is_active, design_version, text_position, button_x, button_y)
values
  ('c1a7f3b2-4d51-4f7a-9e21-6b8d0f17a001', 'معدة موسم 17: النصل الزئبقي',
   'بتتكيف مع فئة البطل — متاحة لحد نهاية الموسم',
   'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/community-posts/carousel/season17-formless-slide.png',
   'navigate', 'EquipmentDetail?itemId=formless_artifact', 'موسم 17', 'شوف المعدة',
   40, false, 1, 'bottom', 4, 77)
on conflict (id) do update set
  action_value = excluded.action_value, title = excluded.title, subtitle = excluded.subtitle,
  image_url = excluded.image_url, badge_text = excluded.badge_text,
  button_text = excluded.button_text, priority = excluded.priority,
  is_active = excluded.is_active, updated_at = now();
