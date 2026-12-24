"""مواجهات الأبطال: مصدر واحد مدموج، وكل علاقة معاها سبب مكتوب من الأبطال نفسهم.

الفكرة (قرار ٢٥ ديسمبر): صف الكونتر ماينفعش يبقى لستة مسحوبة وخلاص، ولازم
كل صف يقول ليه البطل ده بيغلب البطل ده، والسبب يطلع من تفاصيل البطلين نفسهم
(الضرر، التحكم، الاستعادة، المدى، الحصانة) مش من قالب واحد متكرر.

اللي بيعمله الموديول:
1. بيجمع العلاقات من أربع مصادر، كل واحدة بتسجل اسمها على العلاقة:
   - صفحات الكونتر في hokmeta (same-lane / other-lane)
   - صفحات علاقات الأبطال الرسمية في pvp.qq.com (ids بس، مفيش أرقام ولا نصوص)
   - أعمدة التطبيق الحالية (hokmeta api) — نفس أصل hokmeta، فبتتحسب مصدر واحد
   - قايمة المحرّر في hero_counter_guides (بتأكد بس، مابتقررش تعارض)
2. بيحل التعارض بالسلطة: الرسمي الصيني > صفحات hokmeta > hokmeta api > المحرّر.
3. بيكتب سبب لكل علاقة من كيت البطلين. العلاقة اللي مفيش لها تفسير ميكانيكي
   بتتكتب صريحة إن المصدر هو اللي قالها، ومفيش اختراع.
"""

from __future__ import annotations

import html
import json
import re
from typing import Any, Dict, Iterable, List, Optional, Set, Tuple

HOKMETA_COUNTER_PAGE = "https://hokmeta.com/hero/{slug}/counters/"
CN_HERO_LIST = "https://pvp.qq.com/web201605/js/herolist.json"
CN_HERO_DETAIL = "https://pvp.qq.com/web201605/herodetail/{hero_id}.shtml"

# سلطة المصدر عند التعارض — الأعلى بيكسب.
# "admin" هي الصفوف اللي اتحفظت من لوحة الإدارة: هي الحكم النهائي فوق أي مصدر
# مسحوب. لو هو قال إن بطل ضعيف قدام بطل، ده الجواب ومفيش نقاش.
SOURCE_RANK = {
    "admin": 4,        # علاقة محفوظة من لوحة الإدارة (متوسمة بوقت الحفظ)
    "cn_official": 3,
    "hokmeta_pages": 2,
    "hokmeta_api": 1,
    "editorial": 0,    # بذرة من وكيل قديم — مابتغلبش أي مصدر مسحوب
    "legacy": 0,
}

TAG_CONTROL = "التحكم في الحشود"
TAG_HEAL = "التعافي"
TAG_SHIELD = "الواقي"
TAG_DAMAGE = "الضرر"
TAG_CLEANSE = "التطهير"
TAG_IMMUNITY = "الحصانة"
TAG_SILENCE = "الكتم"
TAG_SLOW = "الإبطاء"
TAG_MARK = "العلامة"


def _sanitize(text: str) -> str:
    """اسم صاحب الحساب مايظهرش في نص بيوصل للمستخدم — السبب بيسمّي المصدر بس."""
    return text.replace("طارق", "لوحة الإدارة").replace("Tarek", "the editor")


def _clean(text: Any) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", str(text or ""))).strip()


def hero_profile(row: Dict[str, Any]) -> Dict[str, Any]:
    """بصمة ميكانيكية للبطل من بياناته هو: مهاراته، أدواره، وستاته."""
    skills = row.get("skills") or []
    tags: Set[str] = set()
    texts: List[str] = []
    for skill in skills:
        for tag in skill.get("skillTag") or []:
            name = _clean(tag.get("name"))
            if name:
                tags.add(name)
        texts.append(_clean(skill.get("skillName")))
        texts.append(_clean(skill.get("skillDesc")))
    # القدرات بتتقري من المهارات + نقاط القوة بس. نقاط الضعف بتوصف اللي البطل
    # بيتغلب بيه، فلو خلطناها كانت بتطلع قدرات مش موجودة (مثال: «ضعيف في بداية
    # الجيم» كانت بتتحول لـ«بيضغط من بداية الجيم»).
    strengths_text = " ".join(_clean(x) for x in (row.get("strengths") or []))
    weaknesses_text = " ".join(_clean(x) for x in (row.get("weaknesses") or []))
    blob = " ".join(texts + [strengths_text])
    stats = ((row.get("base_stats") or {}).get("stats") or {})
    roles = set((row.get("role") or {}).get("all") or [])
    return {
        "tags": tags,
        "blob": blob,
        "strengths": strengths_text,
        "weaknesses": weaknesses_text,
        "roles": roles,
        "ranged": stats.get("attack_range") == "ranged",
        "hp": stats.get("max_hp") or 0,
        "skills": skills,
        # بصمات الميكانيكا
        "physical_immunity": bool(re.search(r"منيع\w* ضد الضرر (المادي|الجسدي)|مناعة ضد الضرر (المادي|الجسدي)", blob)),
        "untargetable": "غير قابل" in blob and "استهداف" in blob,
        "cleanse": TAG_CLEANSE in tags or "تطهير" in blob,
        # الكتم بيتقري من وسم المهارة بس: النص الحر في القوة/الضعف بيذكر
        # كلمات مش دقيقة، والوسم هو اللي جاي من اللعبة نفسها.
        "silence": TAG_SILENCE in tags,
        "true_damage": "ضرر حقيقي" in blob,
        "heal_reduction": "تقليل الشفاء" in blob or "تقلل الشفاء" in blob,
        "sustain": TAG_HEAL in tags or "استعادة" in blob or "امتصاص" in blob,
        "shield": TAG_SHIELD in tags,
        "hard_cc": TAG_CONTROL in tags or bool(re.search(r"صعق|إطاحة|اطاحة|تجميد|سحب|تحجير|قمع", blob)),
        "dash": bool(re.search(r"اندفاع|يقفز|قفزة|انتقال فوري|وميض|تخطي التضاريس", blob)),
        "marks": TAG_MARK in tags or "علامة" in blob or "تكديسات" in blob,
        "burst": "قاتل" in roles or "انفجار" in blob,
        "mage": "ساحر" in roles,
        "tank": "مدافع" in roles,
        "support": "داعم" in roles,
        "magic_damage": "سحري" in blob or "سحرية" in blob,
    }


def _first_skill_name(row: Dict[str, Any], want_tags: Iterable[str], keyword: str = "") -> str:
    """اسم أول مهارة فيها الوسم أو الكلمة — بنستخدمه في صياغة السبب."""
    wanted = set(want_tags)
    for skill in row.get("skills") or []:
        tags = {_clean(t.get("name")) for t in (skill.get("skillTag") or [])}
        text = _clean(skill.get("skillName")) + " " + _clean(skill.get("skillDesc"))
        if tags & wanted or (keyword and keyword in text):
            name = _clean(skill.get("skillName"))
            if name:
                return name
    return ""


def _skill(row: Dict[str, Any], want_tags: Iterable[str], keyword: str = "") -> str:
    """اسم مهارة حقيقية من كيت البطل، بوسم أو بكلمة. مفيش اسم = نص وصفي بديل."""
    wanted = set(want_tags)
    for skill in row.get("skills") or []:
        tags = {_clean(t.get("name")) for t in (skill.get("skillTag") or [])}
        text = _clean(skill.get("skillName")) + " " + _clean(skill.get("skillDesc"))
        if (wanted and tags & wanted) or (keyword and keyword in text):
            name = _clean(skill.get("skillName"))
            if name:
                return name
    return ""


def _dmg_word(profile: Dict[str, Any]) -> str:
    return "السحري" if profile["magic_damage"] and not profile["true_damage"] else "الجسدي"


def build_reason(
    loser: Dict[str, Any],
    winner: Dict[str, Any],
    sources: List[str],
    variant_seed: int = 0,
) -> Dict[str, str]:
    """سبب عربي لعلاقة (الفايز بيغلب الخاسر) من كيت الاتنين.

    كل صيغة بتشترط إن الصفة موجودة عند الطرفين، ومابتتكررش بنفس الشكل:
    اسم المهارة الحقيقي، ووصف نقطة ضعف الخاسر، واختيار صياغة بالدور.
    لو مفيش ميكانيكا مدعومة بالبيانات، mechanism = "source_only" والنص بيقول كده.
    """
    L = hero_profile(loser)
    W = hero_profile(winner)
    l_name = (loser.get("name") or {}).get("ar") or (loser.get("name") or {}).get("en") or ""
    w_name = (winner.get("name") or {}).get("ar") or (winner.get("name") or {}).get("en") or ""
    seed = variant_seed
    candidates: List[Tuple[str, str, List[str]]] = []

    if W["physical_immunity"] and not L["magic_damage"]:
        skill = _skill(winner, {TAG_IMMUNITY}, "منيع")
        if skill:
            candidates.append(("physical_immunity", "مناعة من الضرر الجسدي في كيت الفايز", [
                f"مناعة {skill} عند {w_name} من الضرر الجسدي بتلغي ضرر {l_name} الجسدي كله، فمفيش عنده طريقة يضغط بيها.",
                f"{w_name} بيطلع من التبادل بـ{skill} اللي بتمنع الضرر الجسدي، و{l_name} مابيضربش غير جسدي، فالتبادل مائل من الأول.",
                f"{skill} بتخلي الضرر الجسدي صفر على {w_name}، و{l_name} كيت جسدي بالكامل، فبتضيع أهم أداة عنده.",
            ]))
        else:
            candidates.append(("physical_immunity", "مناعة من الضرر الجسدي في كيت الفايز", [
                f"المناعة من الضرر الجسدي عند {w_name} بتلغي ضرر {l_name} الجسدي كله، فمفيش عنده طريقة يضغط بيها.",
                f"{w_name} بيمتص الضرر الجسدي، و{l_name} مابيضربش غير جسدي، فالتبادل مائل من الأول.",
            ]))

    if W["cleanse"] and L["hard_cc"] and not W["hard_cc"]:
        skill = _skill(winner, {TAG_CLEANSE}, "تطهير") or "مهارة التطهير"
        candidates.append(("cleanse_vs_control", "تطهير بيلغي تحكم الخاسر", [
            f"تطهير {skill} عند {w_name} بيشيل تحكم {l_name} قبل ما يشتغل، و{l_name} كل قيمته في التحكم ده.",
            f"{w_name} بينضف تحكم {l_name} بـ{skill}، فالاشتباك اللي {l_name} باني عليه بيضيع.",
            f"تحكم {l_name} بيتشال بـ{skill} عند {w_name}، وده بيخلي {l_name} بلا خطة في الفايت.",
        ]))

    if W["silence"] and (L["mage"] or L["sustain"] or L["burst"]):
        skill = _skill(winner, {TAG_SILENCE}, "كتم")
        if skill:
            candidates.append(("silence", "كتم يقطع سلسلة مهارات الخاسر", [
                f"كتم {skill} عند {w_name} بيقفل سلسلة مهارات {l_name} قبل ما تكتمل.",
                f"{w_name} بيكتم بـ{skill}، و{l_name} بيعتمد على مهاراته ورا بعض، فالسلسلة بتتقطع في نصها.",
                f"{skill} بتمنع {l_name} من إنه يستخدم مهاراته، و{l_name} من غير مهاراته بيبقى بلا ضرر.",
            ]))
        else:
            candidates.append(("silence", "كتم يقطع سلسلة مهارات الخاسر", [
                f"الكتم عند {w_name} بيقفل سلسلة مهارات {l_name} قبل ما تكتمل.",
                f"{l_name} بيعتمد على مهاراته ورا بعض، والكتم عند {w_name} بيقطع السلسلة في نصها.",
            ]))

    if W["true_damage"] and (L["tank"] or L["shield"] or L["hp"] >= 3450):
        skill = _skill(winner, set(), "ضرر حقيقي")
        if skill:
            candidates.append(("true_damage", "ضرر حقيقي بيتجاوز دروع الخاسر", [
                f"الضرر الحقيقي في {skill} بيتجاوز دروع {l_name}، و{l_name} قيمته في التحمل والدروع.",
                f"{w_name} بيضرب {l_name} بضرر حقيقي من {skill}، فالدروع اللي {l_name} بيعتمد عليها مابتحميهوش.",
                f"{l_name} بيبني على الدروع، و{skill} عند {w_name} بتضرب من فوقها بضرر حقيقي.",
            ]))
        else:
            candidates.append(("true_damage", "ضرر حقيقي بيتجاوز دروع الخاسر", [
                f"{w_name} بيطلع ضرر حقيقي بيتجاوز دروع {l_name}، و{l_name} قيمته في التحمل والدروع.",
                f"الدروع اللي {l_name} بيعتمد عليها مابتحميهوش من ضرر {w_name} الحقيقي.",
            ]))

    if W["untargetable"] and (L["marks"] or L["burst"] or L["hard_cc"]):
        skill = _skill(winner, {TAG_IMMUNITY}, "غير قابل")
        if skill:
            candidates.append(("untargetable", "غير قابل للاستهداف يقطع هدف الخاسر", [
                f"{skill} بتخلي {w_name} غير قابل للاستهداف، فهدف {l_name} بيضيع في نص الاشتباك.",
                f"{w_name} بيختفي عن الاستهداف بـ{skill}، و{l_name} محتاج يفضل ملزوق فيه عشان يكمل ضرره.",
                f"لحظة {skill} عند {w_name} بتلغي كل حاجة {l_name} كان بيحضرها.",
            ]))
        else:
            candidates.append(("untargetable", "غير قابل للاستهداف يقطع هدف الخاسر", [
                f"{w_name} بيبقى غير قابل للاستهداف، فهدف {l_name} بيضيع في نص الاشتباك.",
                f"{l_name} محتاج يفضل ملزوق في {w_name} عشان يكمل ضرره، و{w_name} بيختفي عنه في اللحظة الحرجة.",
            ]))

    if W["heal_reduction"] and L["sustain"]:
        skill = _skill(winner, set(), "تقليل الشفاء")
        if skill:
            candidates.append(("heal_reduction", "تقليل شفاء ضد بطل قيمته في الاستعادة", [
                f"تقليل الشفاء في {skill} بيقفل استنزاف {l_name}، والاستنزاف هو كل قيمته.",
                f"{w_name} بيقلل شفاء {l_name} بـ{skill}، فالتبادل الطويل اللي {l_name} بيكسبه بيتحول عليه.",
                f"{l_name} بيعيش على الاستعادة، و{skill} عند {w_name} بتقطعها في نص الفايت.",
            ]))
        else:
            candidates.append(("heal_reduction", "تقليل شفاء ضد بطل قيمته في الاستعادة", [
                f"{w_name} بيقلل شفاء {l_name}، والاستنزاف هو كل قيمة {l_name}، فالتبادل الطويل بيتحول عليه.",
                f"{l_name} بيعيش على الاستعادة، وتقليل الشفاء عند {w_name} بيقطعها في نص الفايت.",
            ]))

    if W["dash"] and L["ranged"] and not L["dash"]:
        skill = _skill(winner, {"الحركة"}, "اندفاع")
        if skill:
            candidates.append(("dive_immobile", "اندفاع على بطل بعيد المدى بلا هروب", [
                f"{skill} بتوصل {w_name} لـ{l_name} وهو ثابت، و{l_name} مفيش عنده أداة هروب.",
                f"{w_name} بيقفل المسافة على {l_name} بـ{skill}، و{l_name} بعيد المدى فبيبقى في مسافة قتل.",
                f"{l_name} بيلعب من بعيد، و{skill} عند {w_name} بتلغي المسافة دي في لحظة.",
            ]))
        else:
            candidates.append(("dive_immobile", "اندفاع على بطل بعيد المدى بلا هروب", [
                f"الاندفاع عند {w_name} بيوصله لـ{l_name} وهو ثابت، و{l_name} مفيش عنده أداة هروب.",
                f"{l_name} بيلعب من بعيد، و{w_name} بيقفل المسافة عليه في لحظة.",
            ]))

    if W["hard_cc"] and L["ranged"] and 0 < L["hp"] < 3350:
        skill = _skill(winner, {TAG_CONTROL}, "صعق")
        if skill:
            candidates.append(("cc_squishy", "تحكم صلب على بطل هش", [
                f"{skill} عند {w_name} بتقفل {l_name} في مكانه قبل ما ضرره يطلع، و{l_name} هش مابيستحملش القفل.",
                f"{w_name} بيثبت {l_name} بالتحكم في {skill}، و{l_name} مابيعيش كفاية عشان يرد.",
                f"{l_name} بيموت من أول تحكم، و{skill} عند {w_name} بتضمن إن التحكم ده بيوصل.",
            ]))
        else:
            candidates.append(("cc_squishy", "تحكم صلب على بطل هش", [
                f"التحكم عند {w_name} بيقفل {l_name} في مكانه قبل ما ضرره يطلع، و{l_name} هش مابيستحملش القفل.",
                f"{l_name} بيموت من أول تحكم، و{w_name} عنده التحكم اللي بيوصل.",
            ]))

    if W["ranged"] and not L["ranged"] and not L["dash"]:
        candidates.append(("range_vs_melee", "مدى أطول ضد بطل قريب بلا اندفاع", [
            f"{w_name} بيلعب من بره مدى {l_name}، و{l_name} قريب ومفيش عنده اندفاع يقفل المسافة.",
            f"{l_name} مابيوصلش لـ{w_name} غير لو المشي له، و{w_name} بيضربه من مسافة أطول في الوقت ده.",
            f"المسافة كلها في صالح {w_name}، و{l_name} قريب فبيتاكل وهو بيحاول يقرب.",
        ]))

    if W["sustain"] and not L["sustain"] and not L["heal_reduction"]:
        candidates.append(("sustain", "استعادة في تبادل طويل ضد بطل بلا استعادة", [
            f"استعادة {w_name} في التبادل الطويل بتكسب {l_name} اللي مفيش عنده استعادة ولا تقليل شفاء.",
            f"{w_name} بيعيد بناء صحته في التبادل، و{l_name} مابيعرفش يعوض اللي بيخسره، فالتعب بيتراكم عليه.",
            f"التبادل الطويل بيكسبه {w_name} بالاستعادة، و{l_name} بلا استعادة فبينزل تحت الأول.",
        ]))

    if W["shield"] and L["burst"] and L["hp"] < 3400:
        skill = _skill(winner, {TAG_SHIELD}, "درع") or "الدرع"
        candidates.append(("shield_vs_burst", "درع بياكل الانفجار", [
            f"{skill} عند {w_name} بياكل انفجار {l_name} الأول، والانفجار هو كل ضرر {l_name}.",
            f"{w_name} بيستقبل انفجار {l_name} بالدرع من {skill}، فدورة الكيل بتاعته بتخلص من غير قتل.",
            f"انفجار {l_name} بيقع على {skill} عند {w_name}، وبعدها بيبقى {l_name} بلا ضرر.",
        ]))

    if "بداية الجيم" in W["strengths"] and "نهاية الجيم" in L["strengths"]:
        candidates.append(("early_pressure", "ضغط بدري ضد بطل بيتقوى متأخر", [
            f"{w_name} بيضغط من بداية الجيم، و{l_name} بيتقوى في نهايته، فالضغط ده بيقفله قبل ما يوصل.",
            f"{l_name} محتاج وقت عشان يشتغل، و{w_name} بياخد منه الوقت ده في بداية الجيم.",
            f"قوة {w_name} في أول الجيم، وقوة {l_name} في آخره، فالاشتباك بدري بيكسبه {w_name}.",
        ]))

    if candidates:
        mechanism, basis, variants = candidates[seed % len(candidates)]
        text = variants[(seed // len(candidates)) % len(variants)]
        return {"ar": _sanitize(text), "basis": basis, "mechanism": mechanism}

    label = " و".join(_source_label(s) for s in sources)
    return {
        "ar": _sanitize(f"{w_name} بيغلبه حسب {label}، ومفيش في بيانات مهارات الأبطال عندنا تفصيل ميكانيكي يفسر العلاقة دي، فبنقولها زي ما المصدر قالها."),
        "basis": "المصدر بس، من غير تفسير ميكانيكي من الكيت",
        "mechanism": "source_only",
    }


def _source_label(source: str) -> str:
    return {
        "cn_official": "موقع اللعبة الرسمي",
        "hokmeta_pages": "صفحة المواجهات في hokmeta",
        "hokmeta_api": "بيانات hokmeta اللي عندنا",
        "admin": "تعديل محفوظ من لوحة الإدارة",
        "editorial": "قايمة المواجهات القديمة",
        "legacy": "بيانات قديمة محفوظة من قبل الدمج",
    }.get(source, source)


# --------------------------------------------------------------------------
# جمع المصادر
# --------------------------------------------------------------------------
def parse_hokmeta_counter_page(raw: str) -> List[str]:
    """أسماء الأبطال اللي بتغلب بطل الصفحة، من صفحة الكونتر في hokmeta."""
    start = raw.find("Best Counters to")
    if start < 0:
        return []
    seg = raw[start:start + 30000]
    names: List[str] = []
    for chunk in re.split(r'<a class="flex flex-col gap-2', seg)[1:]:
        href = re.search(r'href="/hero/([a-z0-9\-]+)/counters/"', chunk)
        if not href:
            continue
        name = re.search(r'text-sm font-semibold text-white">([^<]+)<', chunk)
        if name:
            names.append(html.unescape(name.group(1)).strip())
    return names


def parse_cn_hero_relations(raw_bytes: bytes) -> Dict[str, List[str]]:
    """علاقات البطل من صفحة اللعبة الرسمية: بيرجع {"beats": [...], "losesTo": [...]} بالأرقام."""
    raw = raw_bytes.decode("gb18030", errors="ignore")
    start = raw.find("英雄关系")
    if start < 0:
        return {}
    block = raw[start:start + 16000]
    parts = re.split(r'<div class="hero-info l info"', block)
    out: Dict[str, List[str]] = {}
    labels = {"压制英雄": "beats", "被压制英雄": "losesTo"}
    for part in parts[1:]:
        title = re.search(r"</i>([^<]+)</div>", part)
        if not title:
            continue
        key = labels.get(title.group(1).strip())
        if not key:
            continue
        out[key] = re.findall(r'href="(\d+)\.shtml"', part)
    return out


# --------------------------------------------------------------------------
# الدمج
# --------------------------------------------------------------------------
def merge_edges(
    sources: Dict[Tuple[str, str], Set[str]],
) -> Tuple[Dict[Tuple[str, str], Set[str]], List[Dict[str, Any]]]:
    """بيدمج علاقات (خاسر، فايز) ← مصادر، ويحل التعارض بالسلطة.

    بيرجع (العلاقات النهائية، سجل التعارضات).
    """
    def rank(tags: Set[str]) -> Tuple[int, int]:
        return (max((SOURCE_RANK.get(t, 0) for t in tags), default=0), len(tags))

    drop: Set[Tuple[str, str]] = set()
    conflicts: List[Dict[str, Any]] = []
    for (loser, winner), tags in list(sources.items()):
        reverse = (winner, loser)
        if reverse not in sources or (loser, winner) in drop or reverse in drop:
            continue
        a, b = rank(tags), rank(sources[reverse])
        entry = {
            "kept": [loser, winner],
            "keptSources": sorted(tags),
            "dropped": [winner, loser],
            "droppedSources": sorted(sources[reverse]),
        }
        if a > b:
            drop.add(reverse)
        elif b > a:
            drop.add((loser, winner))
            entry["kept"], entry["dropped"] = [winner, loser], [loser, winner]
            entry["keptSources"], entry["droppedSources"] = sorted(sources[reverse]), sorted(tags)
        else:
            drop.add((loser, winner))
            drop.add(reverse)
            entry["kept"] = []
        conflicts.append(entry)

    final = {key: tags for key, tags in sources.items() if key not in drop}
    return final, conflicts


def admin_flips(conflicts: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """التعارضات اللي تعديل لوحة الإدارة كسبها ضد مصدر مسحوب — قايمة مراجعة.

    مش خطأ: هو الحكم. بس بنسجلها عشان تبقى ظاهرة لو حب يراجع تعديلاته.
    """
    out = []
    for entry in conflicts:
        kept = entry.get("keptSources") or []
        dropped = entry.get("droppedSources") or []
        if "admin" in kept and any(tag in dropped for tag in ("cn_official", "hokmeta_pages", "hokmeta_api")):
            out.append(entry)
    return out


def level_of(tags: Set[str]) -> str:
    """A = مصدرين مستقلين متفقين، B = مصدر واحد ولا حاجة بتناقضه."""
    independent = {t for t in tags if t not in ("legacy", "editorial")}
    return "A" if len(independent) >= 2 else "B"


def build_matchup_rows(
    heroes: List[Dict[str, Any]],
    edges: Dict[Tuple[str, str], Set[str]],
    keep_legacy: bool = True,
) -> Dict[str, Any]:
    """يحوّل العلاقات لصفوف جاهزة للكتابة: أعمدة العرض + أسباب لكل علاقة.

    keep_legacy: البطل اللي مفيش له أي علاقة في أي مصدر بيفضل على بياناته
    القديمة (متوسمة legacy) بدل ما قسم المواجهات بتاعه يبقى فاضي.
    """
    by_id = {str(h["id"]): h for h in heroes}
    edges = dict(edges)
    legacy_heroes: List[str] = []
    if keep_legacy:
        covered = {hero for edge in edges for hero in edge}
        for hero_id, hero in by_id.items():
            if hero_id in covered:
                continue
            current_good = [str(x) for x in (hero.get("goodAgainstHeroIds") or []) if str(x).strip()]
            current_weak = [str(x) for x in (hero.get("weakAgainstHeroIds") or []) if str(x).strip()]
            if not current_good and not current_weak:
                continue
            legacy_heroes.append(hero_id)
            for other in current_weak:
                if other in by_id:
                    edges.setdefault((hero_id, other), set()).add("legacy")
            for other in current_good:
                if other in by_id:
                    edges.setdefault((other, hero_id), set()).add("legacy")
    good: Dict[str, Set[str]] = {hid: set() for hid in by_id}
    weak: Dict[str, Set[str]] = {hid: set() for hid in by_id}
    reasons: Dict[str, Dict[str, Any]] = {hid: {} for hid in by_id}
    source_only = 0

    for index, ((loser, winner), tags) in enumerate(sorted(edges.items())):
        if loser not in by_id or winner not in by_id or loser == winner:
            continue
        weak[loser].add(winner)
        good[winner].add(loser)
        if tags == {"legacy"}:
            # علاقة قديمة مالهاش أي مصدر حالي: بتتحفظ زي ما هي ومابنخترعش ليها
            # تفسير، والسبب بيقول إنها بيانات قديمة.
            reason = {
                "ar": f"علاقة محفوظة من قبل الدمج بين {by_id[loser]['name'].get('ar', '')} و{by_id[winner]['name'].get('ar', '')}، ومفيش مصدر حالي بيأكدها أو بينفيها.",
                "basis": "بيانات قديمة محفوظة",
                "mechanism": "legacy",
            }
        else:
            reason = build_reason(by_id[loser], by_id[winner], sorted(tags), variant_seed=index)
        if reason["mechanism"] == "source_only":
            source_only += 1
        payload = {
            "dir": "losesTo",
            "level": level_of(tags),
            "sources": sorted(tags),
            "ar": reason["ar"],
            "basis": reason["basis"],
            "mechanism": reason["mechanism"],
        }
        reasons[loser][winner] = payload
        # نفس الجملة من ناحية الفايز: هي بتسمي الاتنين، فبتتقرا صح في الاتجاهين.
        reasons[winner][loser] = {**payload, "dir": "beats"}

    def ordered(ids: Set[str]) -> List[str]:
        return sorted(ids, key=lambda value: (len(value), value))

    rows = {}
    for hid in by_id:
        rows[hid] = {
            "goodAgainstHeroIds": ordered(good[hid]),
            "weakAgainstHeroIds": ordered(weak[hid]),
            "matchupReasons": reasons[hid],
        }
    return {
        "rows": rows,
        "stats": {
            "edges": sum(len(v) for v in good.values()),
            "heroes": len(by_id),
            "sourceOnlyReasons": source_only,
            "legacyHeroes": legacy_heroes,
        },
    }

# --------------------------------------------------------------------------
# الشبكة (الموديول مستقل: بيجيب مصادره بنفسه)
# --------------------------------------------------------------------------
UA = "HokHub-Sync/1.0 (+https://github.com/Tarek-Hegazy/hok-hub-app)"
TIMEOUT = 45
RETRIES = 3


def http_bytes(url: str) -> bytes:
    """GET خام — صفحات اللعبة الرسمية بترجع GBK مش UTF-8."""
    import time as _time
    from urllib.error import HTTPError, URLError
    from urllib.request import Request, urlopen

    last: Optional[Exception] = None
    for attempt in range(1, RETRIES + 1):
        try:
            request = Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
            with urlopen(request, timeout=TIMEOUT) as response:
                return response.read()
        except (HTTPError, URLError, TimeoutError) as exc:  # noqa: PERF203
            last = exc
            if attempt < RETRIES:
                _time.sleep(2 * attempt)
    raise RuntimeError(f"تعذر جلب {url}: {last}")


def http_text(url: str) -> str:
    return http_bytes(url).decode("utf-8", "replace")


def collect_sources(
    heroes: List[Dict[str, Any]],
    hokmeta_rows: List[Dict[str, Any]],
    editorial: Dict[str, Dict[str, Any]],
    log: Optional[Any] = None,
) -> Tuple[Dict[Tuple[str, str], Set[str]], Dict[str, Any]]:
    """بيجمع العلاقات من كل المصادر ويرجعها (خاسر، فايز) ← وسوم.

    hokmeta_rows هي صفوف hokmeta/api/heroes.json زي ما هي (فيها slug و tencentId).
    """
    import time as _time

    by_id = {str(h["id"]): h for h in heroes}
    name_to_id: Dict[str, str] = {}
    slug_to_id: Dict[str, str] = {}
    for row in hokmeta_rows:
        hid = str(row.get("tencentId") or "").strip()
        if not hid or hid not in by_id:
            continue
        name = row.get("name")
        if name:
            name_to_id[str(name)] = hid
        if row.get("slug"):
            slug_to_id[str(row["slug"])] = hid

    sources: Dict[Tuple[str, str], Set[str]] = {}
    report: Dict[str, Any] = {"hokmetaPages": 0, "cnOfficial": 0, "hokmetaApi": 0,
                              "admin": 0, "editorial": 0, "adminEdges": 0,
                              "pageFailures": [], "cnFailures": []}

    def add(loser: str, winner: str, tag: str) -> None:
        if loser == winner or loser not in by_id or winner not in by_id:
            return
        sources.setdefault((loser, winner), set()).add(tag)

    # 1) صفحات الكونتر في hokmeta
    for slug, page_hero in sorted(slug_to_id.items()):
        try:
            raw = http_text(HOKMETA_COUNTER_PAGE.format(slug=slug))
        except Exception as exc:  # noqa: BLE001
            report["pageFailures"].append({"slug": slug, "error": str(exc)})
            continue
        for counter_name in parse_hokmeta_counter_page(raw):
            counter_id = name_to_id.get(counter_name)
            if counter_id:
                add(page_hero, counter_id, "hokmeta_pages")
        _time.sleep(0.15)

    # 2) علاقات الأبطال الرسمية في pvp.qq.com (ids بس)
    try:
        cn_list = json.loads(http_text(CN_HERO_LIST).lstrip("\ufeff"))
    except Exception as exc:  # noqa: BLE001
        cn_list = []
        report["cnFailures"].append({"heroList": str(exc)})
    cn_ids = {str(entry.get("ename")) for entry in cn_list if entry.get("ename") is not None}
    for hero_id in sorted(cn_ids & set(by_id)):
        try:
            relations = parse_cn_hero_relations(http_bytes(CN_HERO_DETAIL.format(hero_id=hero_id)))
        except Exception as exc:  # noqa: BLE001
            report["cnFailures"].append({"hero": hero_id, "error": str(exc)})
            continue
        for target in relations.get("beats", []):
            add(target, hero_id, "cn_official")
        for source in relations.get("losesTo", []):
            add(hero_id, source, "cn_official")
        _time.sleep(0.15)

    # 3) بيانات hokmeta اللي عندنا (نفس أصل الصفحات، فبتتسجل باسمها)
    for row in hokmeta_rows:
        hero_id = str(row.get("tencentId") or "").strip()
        if hero_id not in by_id:
            continue
        for counter_name in row.get("counters") or []:
            target = name_to_id.get(str(counter_name))
            if target:
                add(target, hero_id, "hokmeta_api")
        for source_name in row.get("counteredBy") or []:
            target = name_to_id.get(str(source_name))
            if target:
                add(hero_id, target, "hokmeta_api")

    # 4) قايمة المحرّر:
    #   - الصف اللي اتحفظ من لوحة الإدارة (admin_edited_at متسجل) = مصدر كامل
    #     بأعلى سلطة، وبيضيف علاقاته زي ما هي.
    #   - البذرة القديمة (من غير ختم) = بتأكد بس. علاقة موجودة في مصدر مسحوب
    #     بتتوسم editorial، والعلاقة اللي مالهاش أي مصدر تاني بتتسقط ومابتظهرش.
    admin_edges = 0
    seed_only_dropped = 0
    for hero_id, entry in editorial.items():
        counter_ids = entry.get("ids") or []
        is_admin = bool(entry.get("admin"))
        for counter_id in counter_ids:
            key = (hero_id, str(counter_id))
            if is_admin:
                before = len(sources.get(key, ()))
                add(hero_id, str(counter_id), "admin")
                if len(sources.get(key, ())) > before:
                    admin_edges += 1
            elif key in sources:
                add(hero_id, str(counter_id), "editorial")
            else:
                seed_only_dropped += 1

    for tags in sources.values():
        for tag in tags:
            if tag == "hokmeta_pages":
                report["hokmetaPages"] += 1
            elif tag == "cn_official":
                report["cnOfficial"] += 1
            elif tag == "hokmeta_api":
                report["hokmetaApi"] += 1
            elif tag == "admin":
                report["admin"] += 1
            elif tag == "editorial":
                report["editorial"] += 1
    report["adminEdges"] = admin_edges
    report["seedOnlyDropped"] = seed_only_dropped
    return sources, report
