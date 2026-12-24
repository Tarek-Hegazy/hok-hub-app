-- 20261270_hero_matchup_reasons.sql
--
-- سبب لكل علاقة مواجهة، محسوب في السحب مرة واحدة ومخزّن مع الصف.
--
-- القاعدة (طارق، ٢٥ ديسمبر): صف الكونتر ماينفعش يبقى لستة مسحوبة وخلاص. كل صف
-- لازم يقول ليه البطل ده بيغلب البطل ده، والسبب يطلع من كيت البطلين نفسهم
-- (الضرر، التحكم، الاستعادة، المدى، الحصانة) — مش قالب واحد متكرر. والعلاقة
-- اللي مفيش لها تفسير ميكانيكي بتتكتب صريحة إن المصدر هو اللي قالها.
--
-- الشكل: { "<id البطل التاني>": { dir, level, sources, ar, basis, mechanism } }
--   dir = "beats"    → البطل صاحب الصف بيغلب البطل التاني
--   dir = "losesTo"  → البطل التاني بيغلبه
--   level = "A" (مصدرين مستقلين متفقين) أو "B" (مصدر واحد ولا حاجة بتناقضه)
--   sources = hokmeta_pages / cn_official / hokmeta_api / editorial
--   mechanism = اسم القاعدة اللي فسّرت العلاقة، أو "source_only" لو مفيش تفسير
--
-- السبب بيتحسب في sync/sync_game_data.py (sync_matchups) عن طريق
-- sync/hero_matchups.py، فالشاشة بتقراه زي ما هو من غير أي حساب وقت العرض.

alter table public.heroes
  add column if not exists "matchupReasons" jsonb not null default '{}'::jsonb;

comment on column public.heroes."matchupReasons" is
  'سبب كل علاقة مواجهة (id البطل التاني ← {dir,level,sources,ar,basis,mechanism}) — محسوب في السحب من كيت البطلين، والشاشة بتعرضه زي ما هو.';

-- الشاشات بتقرا نفس الأعمدة: heroes."goodAgainstHeroIds"/"weakAgainstHeroIds"
-- للعلاقات، و"matchupReasons" للسبب. قايمة المحرّر في hero_counter_guides
-- بقت للنصايح المكتوبة بس ومش بتتعرض في أي شاشة كونتر.
comment on column public.hero_counter_guides.counter_hero_ids is
  'قديم — مش بيتعرض في أي شاشة. المصدر الوحيد للمواجهات هو أعمدة heroes + matchupReasons.';
