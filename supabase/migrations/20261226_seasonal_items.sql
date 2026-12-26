-- 20261226_seasonal_items.sql
--
-- المعدات الموسمية (أول واحدة: «النصل الزئبقي» — موسم 17 «بلا قيود»).
--
-- الفكرة: المعدة الموسمية صف عادي في equipment، بس عليه موسم وتاريخ انتهاء.
-- التطبيق هو اللي بيقرر الظهور من البيانات: الصف بيختفي لوحده لما تاريخ
-- الانتهاء يعدّي، أو لما الموسم النشط (app_settings.active_season) يبقى موسم
-- تاني — يعني مفيش خطوة يدوية لكل معدة.
--
-- ليه الأعمدة دي على equipment نفسه؟ عشان السحب الأسبوعي مابيلمسش صف
-- source_id بتاعه فاضي، وأي فلترة في التطبيق بتشتغل على نفس الصف بدون جدول
-- جديد يتزامن معاه.

alter table public.equipment add column if not exists season_key text;
alter table public.equipment add column if not exists season_name_ar text;
alter table public.equipment add column if not exists season_name_en text;
alter table public.equipment add column if not exists season_ends_at timestamptz;
alter table public.equipment add column if not exists item_family text;
alter table public.equipment add column if not exists variant_role text;

comment on column public.equipment.season_key is 'مفتاح الموسم (S17) — المعدة الموسمية بس. فاضي = معدة عادية.';
comment on column public.equipment.season_ends_at is 'تاريخ انتهاء الموسم. فاضي = مش منشور رسميًا؛ الإخفاء بيبقى بمفتاح الموسم النشط.';
comment on column public.equipment.item_family is 'عيلة المعدة: النسخ الستة بتتجمّع بنفس القيمة.';
comment on column public.equipment.variant_role is 'نسخة العيلة: tank / fighter / assassin / mage / marksman / mage_support.';

create index if not exists equipment_item_family_idx
  on public.equipment (item_family) where item_family is not null;

-- وجهة لينك لبوستات المجتمع (زرار «افتح …» جوه البوست).
alter table public.community_events add column if not exists link_destination text;

-- الموسم النشط: لما يتحوّل لـS18 كل صفوف S17 تختفي من التطبيق تلقائيًا.
insert into public.app_settings (key, value, updated_at)
values ('active_season', 'S17', now())
on conflict (key) do update set value = excluded.value, updated_at = now();


-- النسخ الستة: نفس النص الرسمي بالعربي والإنجليزي من باتش نوتس 22/12.
insert into public.equipment (
  id, name, cost, attributes, passives, story, short_description, image_url, category, recipe, tags, item_level, build_priority, recommended_roles, is_visible, season_key, season_name_ar, season_name_en, season_ends_at, item_family, variant_role, patch_version
) values
  ($t$formless_artifact_tank$t$, $j${"ar": "النصل الزئبقي (مدافع / دعم مدافع)", "en": "Formless Artifact (Tank / Tank Support)"}$j$, 2040, $j$[{"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+900"}, {"name": {"ar": "دفاع جسدي", "en": "Physical Defense"}, "value": "+150"}, {"name": {"ar": "دفاع سحري", "en": "Magical Defense"}, "value": "+150"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+7.5%"}]$j$, $j$[{"name": {"ar": "تأثير المعدات", "en": "Equipment Effect"}, "description": {"ar": "تتكيف إحصاءات المعدات ديناميكيًا بناءً على فئة البطل. يؤدي استخدام المهارة الخارقة إلى تفعيل تأثير كامن متكيف للمعدات مع فترة تهدئة مدتها 20 ثانية.", "en": "Equipment stats adapt dynamically based on the hero's class. Using Ultimate triggers an adaptive equipment passive effect with a 20s cooldown."}}, {"name": {"ar": "بعد استخدام المهارة الخارقة", "en": "After Ultimate"}, "description": {"ar": "بعد استخدام المهارة الخارقة، يستدعي عاصفة ثلجية لمدة 5 ث تُلحق ضررًا سحريًا بالأعداء القريبين وتُبطئهم.", "en": "After using Ultimate, summons a blizzard for 5s that deals magical damage to nearby enemies and slows them."}}]$j$, $j${"ar": "سلاح من عصر الخارقين ظهر خلال كارثة الوادي، ويمكنه محاكاة تشكيل تدفق البطل وإطلاق القوة المقابلة. بعد أن استخدمه رجال الشرطة في الأصل لتعزيز أنفسهم في القتال، يحمله الآن أبطال الوادي.", "en": "A weapon from the age of the superbeings, awakened during the Gorge Cataclysm. It can mirror the form of a hero's Flow and project the corresponding power. Originally used by enforcers to enhance themselves in combat, it is now wielded by the heroes of the Gorge."}$j$, $t$معدة موسمية للدفاع: صحة ودفاع جسدي وسحري وتقليل تهدئة، وبعد الألتميت عاصفة ثلجية بتضرب الأعداء القريبين وتبطّئهم.$t$, null, $j$[{"ar": "دفاع جسدي", "en": "Physical Defense"}]$j$, $j$[{"item_id": "frosthold_targe", "quantity": 1}, {"item_id": "clandestine_cape", "quantity": 1}]$j$, $j$["موسمي", "موسم 17", "دفاع جسدي", "دفاع سحري", "الصحة القصوى", "مدرع", "دعم"]$j$, $t$3$t$, 1, $j$["tank", "support"]$j$, true, $t$S17$t$, $t$موسم 17 — بلا قيود$t$, $t$Season 17 — Unbound$t$, null, $t$formless_artifact$t$, $t$tank$t$, $t$S17$t$),
  ($t$formless_artifact_fighter$t$, $j${"ar": "النصل الزئبقي (مقاتل)", "en": "Formless Artifact (Fighter)"}$j$, 2040, $j$[{"name": {"ar": "هجوم جسدي", "en": "Physical Attack"}, "value": "+100"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+7.5%"}, {"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+600"}]$j$, $j$[{"name": {"ar": "تأثير المعدات", "en": "Equipment Effect"}, "description": {"ar": "تتكيف إحصاءات المعدات ديناميكيًا بناءً على فئة البطل. يؤدي استخدام المهارة الخارقة إلى تفعيل تأثير كامن متكيف للمعدات مع فترة تهدئة مدتها 20 ثانية.", "en": "Equipment stats adapt dynamically based on the hero's class. Using Ultimate triggers an adaptive equipment passive effect with a 20s cooldown."}}, {"name": {"ar": "بعد استخدام المهارة الخارقة", "en": "After Ultimate"}, "description": {"ar": "بعد استخدام المهارة الخارقة، تستعيد الصحة وتزيد الهجوم، مع منح استعادة صحة إضافية بمرور الوقت وهجوم إضافي لمدة 5 ث لكل بطل عدو قريب.", "en": "After using Ultimate, recovers Health and increases attack, while granting additional Health recovery over time and extra attack for 5s for each enemy hero nearby."}}]$j$, $j${"ar": "سلاح من عصر الخارقين ظهر خلال كارثة الوادي، ويمكنه محاكاة تشكيل تدفق البطل وإطلاق القوة المقابلة. بعد أن استخدمه رجال الشرطة في الأصل لتعزيز أنفسهم في القتال، يحمله الآن أبطال الوادي.", "en": "A weapon from the age of the superbeings, awakened during the Gorge Cataclysm. It can mirror the form of a hero's Flow and project the corresponding power. Originally used by enforcers to enhance themselves in combat, it is now wielded by the heroes of the Gorge."}$j$, $t$معدة موسمية للمقاتلين: هجوم جسدي وتقليل تهدئة وصحة، وبعد الألتميت استعادة صحة وهجوم إضافي بيزيد مع كل عدو قريب.$t$, null, $j$[{"ar": "هجوم جسدي", "en": "Physical Attack"}]$j$, $j$[{"item_id": "storm_sword", "quantity": 1}, {"item_id": "cuirass_of_swiftness", "quantity": 1}]$j$, $j$["موسمي", "موسم 17", "هجوم جسدي", "الصحة القصوى", "مقاتل"]$j$, $t$3$t$, 1, $j$["fighter"]$j$, true, $t$S17$t$, $t$موسم 17 — بلا قيود$t$, $t$Season 17 — Unbound$t$, null, $t$formless_artifact$t$, $t$fighter$t$, $t$S17$t$),
  ($t$formless_artifact_assassin$t$, $j${"ar": "النصل الزئبقي (قاتل)", "en": "Formless Artifact (Assassin)"}$j$, 2040, $j$[{"name": {"ar": "هجوم جسدي", "en": "Physical Attack"}, "value": "+135"}, {"name": {"ar": "سرعة الحركة", "en": "Movement Speed"}, "value": "+7.5%"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+7.5%"}]$j$, $j$[{"name": {"ar": "تأثير المعدات", "en": "Equipment Effect"}, "description": {"ar": "تتكيف إحصاءات المعدات ديناميكيًا بناءً على فئة البطل. يؤدي استخدام المهارة الخارقة إلى تفعيل تأثير كامن متكيف للمعدات مع فترة تهدئة مدتها 20 ثانية.", "en": "Equipment stats adapt dynamically based on the hero's class. Using Ultimate triggers an adaptive equipment passive effect with a 20s cooldown."}}, {"name": {"ar": "بعد استخدام المهارة الخارقة", "en": "After Ultimate"}, "description": {"ar": "بعد استخدام المهارة الخارقة، يتم اكتساب تقليل فترة التهدئة ومكافأة سرعة الحركة فورًا لمدة 5 ثوانٍ. يُعاد تعيينها بعد هزيمة بطل أو المساعدة في هزيمته.", "en": "After using Ultimate, immediately gains Cooldown Reduction and a Movement Speed bonus for 5s. Resets after defeating a hero or assisting."}}]$j$, $j${"ar": "سلاح من عصر الخارقين ظهر خلال كارثة الوادي، ويمكنه محاكاة تشكيل تدفق البطل وإطلاق القوة المقابلة. بعد أن استخدمه رجال الشرطة في الأصل لتعزيز أنفسهم في القتال، يحمله الآن أبطال الوادي.", "en": "A weapon from the age of the superbeings, awakened during the Gorge Cataclysm. It can mirror the form of a hero's Flow and project the corresponding power. Originally used by enforcers to enhance themselves in combat, it is now wielded by the heroes of the Gorge."}$j$, $t$معدة موسمية للقتلة: هجوم جسدي وسرعة حركة وتقليل تهدئة، وبعد الألتميت تقليل تهدئة وسرعة إضافية بتترجع تاني بعد أي قتل أو مساعدة.$t$, null, $j$[{"ar": "هجوم جسدي", "en": "Physical Attack"}]$j$, $j$[{"item_id": "meteor", "quantity": 1}, {"item_id": "lance_of_swiftness", "quantity": 1}]$j$, $j$["موسمي", "موسم 17", "هجوم جسدي", "سرعة الحركة", "قاتل", "غابة"]$j$, $t$3$t$, 1, $j$["assassin", "jungler"]$j$, true, $t$S17$t$, $t$موسم 17 — بلا قيود$t$, $t$Season 17 — Unbound$t$, null, $t$formless_artifact$t$, $t$assassin$t$, $t$S17$t$),
  ($t$formless_artifact_mage$t$, $j${"ar": "النصل الزئبقي (ساحر)", "en": "Formless Artifact (Mage)"}$j$, 2040, $j$[{"name": {"ar": "هجوم سحري", "en": "Magical Attack"}, "value": "+160"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+10%"}, {"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+700"}]$j$, $j$[{"name": {"ar": "تأثير المعدات", "en": "Equipment Effect"}, "description": {"ar": "تتكيف إحصاءات المعدات ديناميكيًا بناءً على فئة البطل. يؤدي استخدام المهارة الخارقة إلى تفعيل تأثير كامن متكيف للمعدات مع فترة تهدئة مدتها 20 ثانية.", "en": "Equipment stats adapt dynamically based on the hero's class. Using Ultimate triggers an adaptive equipment passive effect with a 20s cooldown."}}, {"name": {"ar": "بعد استخدام المهارة الخارقة", "en": "After Ultimate"}, "description": {"ar": "بعد استخدام المهارة الخارقة، يتم اكتساب دفعة فورية لتقليل فترة التهدئة، يتبعها تقليل متواصل لفترة التهدئة لمدة 5 ثوانٍ.", "en": "After using Ultimate, gains an instant Cooldown Reduction burst followed by continuous Cooldown Reduction for 5s."}}]$j$, $j${"ar": "سلاح من عصر الخارقين ظهر خلال كارثة الوادي، ويمكنه محاكاة تشكيل تدفق البطل وإطلاق القوة المقابلة. بعد أن استخدمه رجال الشرطة في الأصل لتعزيز أنفسهم في القتال، يحمله الآن أبطال الوادي.", "en": "A weapon from the age of the superbeings, awakened during the Gorge Cataclysm. It can mirror the form of a hero's Flow and project the corresponding power. Originally used by enforcers to enhance themselves in combat, it is now wielded by the heroes of the Gorge."}$j$, $t$معدة موسمية للسحرة: هجوم سحري وتقليل تهدئة وصحة، وبعد الألتميت دفعة تقليل تهدئة فورية وبعدها تقليل مستمر 5 ثواني.$t$, null, $j$[{"ar": "سحري", "en": "Magic"}]$j$, $j$[{"item_id": "sage_s_codex", "quantity": 1}, {"item_id": "nebulon_wood", "quantity": 1}]$j$, $j$["موسمي", "موسم 17", "هجوم سحري", "تقليل وقت التهدئة", "ساحر"]$j$, $t$3$t$, 1, $j$["mage"]$j$, true, $t$S17$t$, $t$موسم 17 — بلا قيود$t$, $t$Season 17 — Unbound$t$, null, $t$formless_artifact$t$, $t$mage$t$, $t$S17$t$),
  ($t$formless_artifact_marksman$t$, $j${"ar": "النصل الزئبقي (قناص)", "en": "Formless Artifact (Marksman)"}$j$, 2040, $j$[{"name": {"ar": "هجوم جسدي", "en": "Physical Attack"}, "value": "+40"}, {"name": {"ar": "معدل الضربة الحرجة", "en": "Critical Rate"}, "value": "+20%"}, {"name": {"ar": "سرعة الهجوم", "en": "Attack Speed"}, "value": "+20%"}, {"name": {"ar": "سرقة الحياة الجسدية", "en": "Physical Lifesteal"}, "value": "+15%"}]$j$, $j$[{"name": {"ar": "تأثير المعدات", "en": "Equipment Effect"}, "description": {"ar": "تتكيف إحصاءات المعدات ديناميكيًا بناءً على فئة البطل. يؤدي استخدام المهارة الخارقة إلى تفعيل تأثير كامن متكيف للمعدات مع فترة تهدئة مدتها 20 ثانية.", "en": "Equipment stats adapt dynamically based on the hero's class. Using Ultimate triggers an adaptive equipment passive effect with a 20s cooldown."}}, {"name": {"ar": "بعد استخدام المهارة الخارقة", "en": "After Ultimate"}, "description": {"ar": "بعد استخدام المهارة الخارقة، يكتسب مكافأة لسرعة الهجوم لمدة 5 ث ويستدعي 15 سيفًا طائرًا حول البطل لمهاجمة أهداف العدو القريبة.", "en": "After using Ultimate, gains bonus Attack Speed for 5s and summons 15 Flying Swords around the hero to attack nearby enemy targets."}}]$j$, $j${"ar": "سلاح من عصر الخارقين ظهر خلال كارثة الوادي، ويمكنه محاكاة تشكيل تدفق البطل وإطلاق القوة المقابلة. بعد أن استخدمه رجال الشرطة في الأصل لتعزيز أنفسهم في القتال، يحمله الآن أبطال الوادي.", "en": "A weapon from the age of the superbeings, awakened during the Gorge Cataclysm. It can mirror the form of a hero's Flow and project the corresponding power. Originally used by enforcers to enhance themselves in combat, it is now wielded by the heroes of the Gorge."}$j$, $t$معدة موسمية للرماة: هجوم جسدي ومعدل ضربة حرجة وسرعة هجوم وسرقة حياة، وبعد الألتميت سرعة هجوم إضافية و15 سيف طائر بيضربوا الأعداء القريبين.$t$, null, $j$[{"ar": "هجوم جسدي", "en": "Physical Attack"}]$j$, $j$[{"item_id": "bloodsoul", "quantity": 1}, {"item_id": "cloud_piercer", "quantity": 1}]$j$, $j$["موسمي", "موسم 17", "هجوم جسدي", "معدل الضربة الحرجة", "سرعة الهجوم", "قناص"]$j$, $t$3$t$, 1, $j$["marksman"]$j$, true, $t$S17$t$, $t$موسم 17 — بلا قيود$t$, $t$Season 17 — Unbound$t$, null, $t$formless_artifact$t$, $t$marksman$t$, $t$S17$t$),
  ($t$formless_artifact_mage_support$t$, $j${"ar": "النصل الزئبقي (دعم ساحر)", "en": "Formless Artifact (Mage Support)"}$j$, 2040, $j$[{"name": {"ar": "هجوم سحري", "en": "Magical Attack"}, "value": "+100"}, {"name": {"ar": "تقليل وقت التهدئة", "en": "Cooldown Reduction"}, "value": "+10%"}, {"name": {"ar": "الصحة القصوى", "en": "Max Health"}, "value": "+1000"}]$j$, $j$[{"name": {"ar": "تأثير المعدات", "en": "Equipment Effect"}, "description": {"ar": "تتكيف إحصاءات المعدات ديناميكيًا بناءً على فئة البطل. يؤدي استخدام المهارة الخارقة إلى تفعيل تأثير كامن متكيف للمعدات مع فترة تهدئة مدتها 20 ثانية.", "en": "Equipment stats adapt dynamically based on the hero's class. Using Ultimate triggers an adaptive equipment passive effect with a 20s cooldown."}}, {"name": {"ar": "بعد استخدام المهارة الخارقة", "en": "After Ultimate"}, "description": {"ar": "بعد استخدام المهارة الخارقة، تستعيد الصحة والمانا لزملاء الفريق القريبين 3 مرات.", "en": "After using Ultimate, restores Health and Mana to nearby teammates 3 times."}}]$j$, $j${"ar": "سلاح من عصر الخارقين ظهر خلال كارثة الوادي، ويمكنه محاكاة تشكيل تدفق البطل وإطلاق القوة المقابلة. بعد أن استخدمه رجال الشرطة في الأصل لتعزيز أنفسهم في القتال، يحمله الآن أبطال الوادي.", "en": "A weapon from the age of the superbeings, awakened during the Gorge Cataclysm. It can mirror the form of a hero's Flow and project the corresponding power. Originally used by enforcers to enhance themselves in combat, it is now wielded by the heroes of the Gorge."}$j$, $t$معدة موسمية للدعم الساحر: هجوم سحري وتقليل تهدئة وصحة كبيرة، وبعد الألتميت استعادة صحة ومانا لزملاء الفريق القريبين 3 مرات.$t$, null, $j$[{"ar": "سحري", "en": "Magic"}]$j$, $j$[{"item_id": "nebulon_wood", "quantity": 1}, {"item_id": "cuirass_of_swiftness", "quantity": 1}]$j$, $j$["موسمي", "موسم 17", "هجوم سحري", "الصحة القصوى", "دعم"]$j$, $t$3$t$, 1, $j$["support"]$j$, true, $t$S17$t$, $t$موسم 17 — بلا قيود$t$, $t$Season 17 — Unbound$t$, null, $t$formless_artifact$t$, $t$mage_support$t$, $t$S17$t$)
on conflict (id) do update set
    name = excluded.name,
    cost = excluded.cost,
    attributes = excluded.attributes,
    passives = excluded.passives,
    story = excluded.story,
    short_description = excluded.short_description,
    image_url = excluded.image_url,
    category = excluded.category,
    recipe = excluded.recipe,
    tags = excluded.tags,
    item_level = excluded.item_level,
    build_priority = excluded.build_priority,
    recommended_roles = excluded.recommended_roles,
    is_visible = excluded.is_visible,
    season_key = excluded.season_key,
    season_name_ar = excluded.season_name_ar,
    season_name_en = excluded.season_name_en,
    season_ends_at = excluded.season_ends_at,
    item_family = excluded.item_family,
    variant_role = excluded.variant_role,
    patch_version = excluded.patch_version,
    updated_at = now();

-- شريحة الكاروسيل: بتفتح نسخة المدافع، ومنها صف النسخ الستة.
insert into public.carousel_items
  (id, title, subtitle, image_url, action_type, action_value, badge_text, button_text,
   priority, is_active, design_version, text_position, button_x, button_y)
values
  ('c1a7f3b2-4d51-4f7a-9e21-6b8d0f17a001', 'معدة موسم 17: النصل الزئبقي',
   'بتتكيف مع فئة البطل — متاحة لحد نهاية الموسم',
   'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/community-posts/carousel/season17-formless-cover.jpeg', 'navigate', 'EquipmentDetail?itemId=formless_artifact_tank',
   'موسم 17', 'شوف المعدة', 40, true, 1, 'bottom', 4, 77)
on conflict (id) do update set
  title = excluded.title, subtitle = excluded.subtitle, image_url = excluded.image_url,
  action_type = excluded.action_type, action_value = excluded.action_value,
  badge_text = excluded.badge_text, button_text = excluded.button_text,
  priority = excluded.priority, is_active = excluded.is_active,
  design_version = excluded.design_version, text_position = excluded.text_position,
  button_x = excluded.button_x, button_y = excluded.button_y, updated_at = now();

-- بوست «إعلان رسمي» في الأحداث.
insert into public.community_events
  (id, created_by, title, description, image_url, mode, is_active, event_label,
   allow_comments, is_official, is_pinned, link_destination)
values
  ('e17b1d64-9a2c-4c58-8f31-2d7e5a91b002', '30085fb8-1362-4fff-b195-0a36211979dd', 'معدة موسم 17: النصل الزئبقي', $d$معدة موسم 17 الجديدة «النصل الزئبقي»: سلاح من عصر الخارقين بيحاكي تدفق البطل، فإحصاءاته وتأثيره بيتغيّروا حسب فئة البطل. السعر 2040 جولد لكل نسخة، والتأثير بيشتغل بعد استخدام المهارة الخارقة (فترة تهدئة 20 ثانية).

• مدافع / دعم مدافع: +900 صحة، +150 دفاع جسدي، +150 دفاع سحري، +7.5% تقليل تهدئة. بعد الألتميت: عاصفة ثلجية 5 ثواني بتضرب الأعداء القريبين وتبطّئهم.
• مقاتل: +100 هجوم جسدي، +7.5% تقليل تهدئة، +600 صحة. بعد الألتميت: استعادة صحة وهجوم أعلى، وصحة إضافية بمرور الوقت وهجوم إضافي لكل عدو قريب لمدة 5 ثواني.
• قاتل: +135 هجوم جسدي، +7.5% سرعة حركة، +7.5% تقليل تهدئة. بعد الألتميت: تقليل تهدئة وسرعة حركة فورًا لمدة 5 ثواني، وبتترجع تاني بعد أي قتل أو مساعدة.
• ساحر: +160 هجوم سحري، +10% تقليل تهدئة، +700 صحة. بعد الألتميت: دفعة تقليل تهدئة فورية وبعدها تقليل مستمر 5 ثواني.
• قناص: +40 هجوم جسدي، +20% معدل ضربة حرجة، +20% سرعة هجوم، +15% سرقة حياة جسدية. بعد الألتميت: سرعة هجوم إضافية و15 سيف طائر حواليك بيضربوا الأعداء القريبين.
• دعم ساحر: +100 هجوم سحري، +10% تقليل تهدئة، +1000 صحة. بعد الألتميت: استعادة صحة ومانا لزملاء الفريق القريبين 3 مرات.

مهم: المعدة موسمية — متاحة لحد نهاية موسم 17 بس، وبعدها بتختفي من التطبيق تلقائيًا. تقدر تفتحها من هنا وتشوف النسخة اللي تناسب بطلك.$d$,
   'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/community-posts/carousel/season17-formless-cover.jpeg', 'announcement', true, 'معدة جديدة', true, true, true,
   'EquipmentDetail?itemId=formless_artifact_tank')
on conflict (id) do update set
  title = excluded.title, description = excluded.description, image_url = excluded.image_url,
  event_label = excluded.event_label, is_official = excluded.is_official,
  is_pinned = excluded.is_pinned, is_active = excluded.is_active,
  link_destination = excluded.link_destination, updated_at = now();
