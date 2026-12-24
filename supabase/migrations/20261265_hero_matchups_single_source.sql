-- 20261265_hero_matchups_single_source.sql
--
-- مصدر واحد للمواجهات: عمودين الأبطال هما الحقيقة، وكل شاشة بتقرا منهم.
--
-- قبل كده: صفحة تفاصيل البطل كانت بتقرا heroes."weakAgainstHeroIds" (من سحب
-- بيانات اللعبة)، وشاشة «كونتر الهيرو» كانت بتقرا hero_counter_guides.
-- counter_hero_ids (قايمة مكتوبة بإيد المحرّر) — فكانوا بيعرضوا قايمتين مختلفين
-- لنفس البطل، وده اللي طارق سمّاه «غلط كبير أوي».
--
-- دلوقتي: الشاشتين بيقروا العمودين دول بالحرف. السحب بيكتبهم من مصدر المواجهات
-- (hokmeta، اللي بيقول إن أرقامه من إحصاءات رانك Camp HOK)، وبيصلّحهم لما
-- يتغيّروا. عمود المحرّر بيفضل للنصايح بس.

comment on column public.heroes."goodAgainstHeroIds" is
  'أبطال البطل ده بيغلبهم — مصدر المواجهات الوحيد (sync/sync_game_data.py). كل الشاشات بتقرا من هنا.';

comment on column public.heroes."weakAgainstHeroIds" is
  'أبطال بيغلبوا البطل ده — مصدر المواجهات الوحيد (sync/sync_game_data.py). كل الشاشات بتقرا من هنا.';

comment on column public.hero_counter_guides.counter_hero_ids is
  'قديم — مش بيتعرض في أي شاشة. قوايم المواجهات بقت من heroes."goodAgainstHeroIds"/"weakAgainstHeroIds". العمود متساب للرجوع لو احتجناه.';

-- البطل اللي المصدر مالوش عنه بيانات (الأبطال الجداد قبل ما المصدر يلحقهم):
-- لو العمودين فاضيين وعنده قايمة محرّر، بنستخدمها كبداية بدل ما يظهر فاضي.
-- مابيتلمسش أي بطل عنده بيانات من المصدر.
update public.heroes h
set "weakAgainstHeroIds" = g.counter_hero_ids
from public.hero_counter_guides g
where g.hero_id = h.id
  and g.is_visible is not false
  and coalesce(array_length(g.counter_hero_ids, 1), 0) > 0
  and coalesce(array_length(h."weakAgainstHeroIds", 1), 0) = 0
  and coalesce(array_length(h."goodAgainstHeroIds", 1), 0) = 0;

-- القايمة اللي المحرّر كتبها بتتحفظ في أرشيف قبل ما تتشال، عشان الرجوع يبقى
-- ممكن من غير ما نعيد البحث.
create table if not exists public.hero_counter_guides_archive (
  hero_id text primary key,
  counter_hero_ids text[],
  archived_at timestamptz not null default now(),
  why text
);

insert into public.hero_counter_guides_archive (hero_id, counter_hero_ids, why)
select hero_id, counter_hero_ids,
       'اتشالت من العرض 2026-12-24: كانت بتتناقض مع مصدر المواجهات (heroes.goodAgainstHeroIds/weakAgainstHeroIds)'
from public.hero_counter_guides
where coalesce(array_length(counter_hero_ids, 1), 0) > 0
on conflict (hero_id) do nothing;

-- التطبيق الحالي بيرجع للمحرّك لما القايمة تكون فاضية، فالنسخة اللي على
-- التليفون بقت متسقة فورًا من غير ما تستنى تحديث.
update public.hero_counter_guides set counter_hero_ids = null
where coalesce(array_length(counter_hero_ids, 1), 0) > 0;
