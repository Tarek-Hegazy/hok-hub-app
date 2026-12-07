// src/data/dummyData.ts

// 1. تعريف الأنواع المحدثة والجديدة

/**
 * يمثل مهارة بطل
 */
export interface Skill {
  id: string;
  name: { ar: string; en: string };
  image_url: string;
  description: { ar: string; en: string };
  tags: string[]; // مثال: ["تحكم جماعي", "ضرر انفجاري"]
  cooldown: string; // مثال: "10/9.5/9/8.5s"
}

/**
 * يمثل خطوة في كومبو قتالي
 */
export interface ComboStep {
  type: "skill" | "basic_attack";
  skillId?: string; // id المهارة من قائمة مهارات البطل
}

/**
 * يمثل فيديو شرح من يوتيوب
 */
export interface GuideVideo {
  title: { ar: string; en: string };
  youtubeId: string; // فقط الـ ID الخاص بالفيديو
  channelName?: string;
}

/**
 * يمثل بناء (مجموعة معدات) للبطل
 */
export interface HeroBuild {
  name: { ar: string; en: string };
  source?: { ar: string; en: string }; // مثال: "أفضل لاعب في العالم" أو "اقتراح من مجتمع اللاعبين"
  itemIds: string[];
}

// ... (واجهات Equipment و Spell تبقى كما هي)
export interface Equipment {
  id: string;
  name: { ar: string; en: string };
  description: { ar: string; en: string };
  image_url: string;
  category: { ar: string; en: string };
  goodForHeroIds: string[];
  counterToHeroIds: string[];
}

export interface Spell {
  id: string;
  name: { ar: string; en: string };
  image_url: string;
  cooldown: string;
  summary: { ar: string; en: string };
  description: { ar: string; en: string };
}

/**
 * الواجهة الجديدة للبطل، أصبحت أكثر تفصيلاً
 */
export interface Hero {
  id: string;
  name: { ar: string; en: string };
  role: { ar: string; en: string };
  lane: { ar: string; en: string }; // <-- جديد: مسار اللعب للفلترة
  image_url: string; // صورة مصغرة للقائمة
  full_image_url: string; // صورة كاملة لصفحة التفاصيل
  description: { ar: string; en: string }; // <-- جديد: وصف قصير للبطل
  playstyleGuide: { ar: string; en: string }; // <-- جديد: شرح طريقة اللعب لمساعدة المستخدم والذكاء الاصطناعي
  skills: Skill[]; // <-- جديد: قائمة مهارات البطل
  combo: ComboStep[]; // <-- جديد: الكومبو القتالي
  recommendedSpellIds: string[]; // <-- جديد: التعويذات الموصى بها
  builds: HeroBuild[]; // <-- تحديث: أصبح الآن قائمة بالـ Builds
  goodAgainstHeroIds: string[]; // <-- جديد: جيد ضد
  weakAgainstHeroIds: string[]; // <-- جديد: ضعيف ضد
  guideVideos: GuideVideo[]; // <-- جديد: فيديوهات الشرح
  heartsCount: number; // <-- جديد: عدد القلوب
}

// 2. بيانات المعدات الوهمية (تبقى كما هي)
export const DUMMY_EQUIPMENT: Equipment[] = [
  {
    id: "item1",
    name: { ar: "شفرة اليأس", en: "Blade of Despair" },
    description: {
      ar: "يزيد الضرر بشكل هائل.",
      en: "Greatly increases damage.",
    },
    image_url: "https://picsum.photos/seed/item1/100",
    category: { ar: "هجوم جسدي", en: "Physical Attack" },
    goodForHeroIds: ["hero2", "hero3"],
    counterToHeroIds: ["hero4"],
  },
  {
    id: "item2",
    name: { ar: "عصا الريش", en: "Feather of Heaven" },
    description: { ar: "يزيد من سرعة الهجوم.", en: "Increases attack speed." },
    image_url: "https://picsum.photos/seed/item2/100",
    category: { ar: "هجوم سحري", en: "Magic Attack" },
    goodForHeroIds: ["hero1"],
    counterToHeroIds: [],
  },
  {
    id: "item7",
    name: { ar: "عصا الريش", en: "Feather of Heaven" },
    description: { ar: "يزيد من سرعة الهجوم.", en: "Increases attack speed." },
    image_url: "https://picsum.photos/seed/item2/100",
    category: { ar: "هجوم سحري", en: "Magic Attack" },
    goodForHeroIds: ["hero1"],
    counterToHeroIds: [],
  },
  {
    id: "item3",
    name: { ar: "درع أثينا", en: "Athena's Shield" },
    description: {
      ar: "يوفر درعًا ضد السحر.",
      en: "Provides a shield against magic.",
    },
    image_url: "https://picsum.photos/seed/item3/100",
    category: { ar: "دفاع سحري", en: "Magic Defense" },
    goodForHeroIds: ["hero4"],
    counterToHeroIds: ["hero1"],
  },
  {
    id: "item4",
    name: { ar: "الدرع المتوهج", en: "Brute Force Breastplate" },
    description: {
      ar: "يزيد من الدفاع والحركة.",
      en: "Increases defense and movement.",
    },
    image_url: "https://picsum.photos/seed/item4/100",
    category: { ar: "دفاع جسدي", en: "Physical Defense" },
    goodForHeroIds: ["hero2", "hero4"],
    counterToHeroIds: [],
  },
  {
    id: "item5",
    name: { ar: "صولجان البرق", en: "Lightning Truncheon" },
    description: { ar: "ضرر سحري إضافي.", en: "Extra magic damage." },
    image_url: "https://picsum.photos/seed/item5/100",
    category: { ar: "هجوم سحري", en: "Magic Attack" },
    goodForHeroIds: ["hero1"],
    counterToHeroIds: [],
  },
  {
    id: "item6",
    name: { ar: "مخلب هاس", en: "Haas's Claws" },
    description: {
      ar: "يوفر سرقة حياة جسدية.",
      en: "Provides physical lifesteal.",
    },
    image_url: "https://picsum.photos/seed/item6/100",
    category: { ar: "هجوم جسدي", en: "Physical Attack" },
    goodForHeroIds: ["hero3"],
    counterToHeroIds: [],
  },
];

// 3. بيانات الأبطال الوهمية (تم تحديثها بالكامل)
export const DUMMY_HEROES: Hero[] = [
  // --- البطل الأول: بيانات كاملة كمثال ---
  {
    id: "hero1",
    name: { ar: "أورورا", en: "Aurora" },
    role: { ar: "ساحر", en: "Mage" },
    lane: { ar: "المسار الأوسط", en: "Mid Lane" },
    image_url: "https://picsum.photos/seed/hero1/150",
    full_image_url: "https://picsum.photos/seed/hero1-full/400/600",
    description: {
      ar: "ملكة الجليد التي تجمد أعداءها في مكانهم بقوتها السحرية المدمرة.",
      en: "The queen of ice who freezes her enemies in place with devastating magical power.",
    },
    playstyleGuide: {
      ar: "تعتمد أورورا على ملء شريط الطاقة السلبية لتجميد الأعداء باستخدام أي مهارة. أفضل طريقة للعب هي الاختباء وانتظار اللحظة المناسبة لاستخدام الكومبو الكامل على الأعداء المتجمعين.",
      en: "Aurora relies on filling her passive bar to freeze enemies with any skill. The best playstyle is to hide and wait for the right moment to unleash the full combo on grouped enemies.",
    },
    skills: [
      {
        id: "h1s1",
        name: { ar: "الصقيع الصادم", en: "Frost Shock" },
        image_url: "https://picsum.photos/seed/h1s1/100",
        description: {
          ar: "تطلق صاروخًا جليديًا يسبب ضررًا سحريًا ويبطئ الهدف.",
          en: "Fires a frost missile that deals magic damage and slows the target.",
        },
        tags: ["إبطاء", "ضرر"],
        cooldown: "4.0s",
      },
      {
        id: "h1s2",
        name: { ar: "الصقيع المر", en: "Bitter Frost" },
        image_url: "https://picsum.photos/seed/h1s2/100",
        description: {
          ar: "تسبب ضررًا سحريًا للأعداء في منطقة محددة وتبطئهم بشدة.",
          en: "Deals magic damage to enemies in a target area and greatly slows them.",
        },
        tags: ["ضرر جماعي", "إبطاء"],
        cooldown: "12/11/10/9s",
      },
      {
        id: "h1s3",
        name: { ar: "التدمير البارد", en: "Cold Destruction" },
        image_url: "https://picsum.photos/seed/h1s3/100",
        description: {
          ar: "تستدعي صخرة جليدية عملاقة لضرب موقع محدد، مما يسبب ضررًا سحريًا هائلاً ويبطئ جميع الأعداء المصابين.",
          en: "Summons a giant icy rock to smash a target location, dealing massive magic damage and slowing all enemies hit.",
        },
        tags: ["ضرر انفجاري", "ضرر جماعي"],
        cooldown: "50/45/40s",
      },
    ],
    combo: [
      { type: "skill", skillId: "h1s2" },
      { type: "skill", skillId: "h1s3" },
      { type: "skill", skillId: "h1s1" },
      { type: "basic_attack" },
    ],
    recommendedSpellIds: ["spell3", "spell1"],
    builds: [
      {
        name: { ar: "بناء الضرر الانفجاري", en: "Burst Damage Build" },
        source: { ar: "الأكثر شيوعًا", en: "Most Common" },
        itemIds: ["item2", "item5", "item1", "item3", "item7", "item4"],
      },
      {
        name: { ar: "بناء مضاد للمدرعين", en: "Anti-Tank Build" },
        source: { ar: "للمحترفين", en: "Pro Player" },
        itemIds: ["item5", "item2", "item7", "item1"],
      },
    ],
    goodAgainstHeroIds: ["hero3"],
    weakAgainstHeroIds: ["hero2", "hero4"],
    // في بيانات DUMMY_HEROES للبطل hero1
    guideVideos: [
      {
        title: { ar: "شرح كامل لأورورا", en: "Full Aurora Gameplay Guide" },
        youtubeId: "dQw4w9WgXcQ",
        channelName: "قناة اللاعب الأول", // <-- أضف اسم صانع المحتوى
      },
      {
        title: { ar: "أفضل الكومبوهات والخدع", en: "Best Combos and Tricks" },
        youtubeId: "oHg5SJYRHA0",
        channelName: "محترف الألعاب", // <-- أضف اسم صانع المحتوى
      },
    ],
    heartsCount: 1520,
  },
  // --- الأبطال الآخرون: بيانات مختصرة بنفس الهيكل ---
  {
    id: "hero2",
    name: { ar: "زين", en: "Zane" },
    role: { ar: "محارب", en: "Fighter" },
    lane: { ar: "مسار الخبرة", en: "EXP Lane" },
    image_url: "https://picsum.photos/seed/hero2/150",
    full_image_url: "https://picsum.photos/seed/hero2-full/400/600",
    description: {
      ar: "محارب شرس لا يخشى الغوص في قلب المعركة.",
      en: "A fierce warrior who is not afraid to dive into the heart of battle.",
    },
    playstyleGuide: {
      ar: "استخدم مهاراتك للتنقل بسرعة ومفاجأة الأعداء.",
      en: "Use your skills to move quickly and surprise enemies.",
    },
    skills: [], // (يتم إضافة المهارات هنا)
    combo: [],
    recommendedSpellIds: ["spell2"],
    builds: [
      {
        name: { ar: "بناء قياسي", en: "Standard Build" },
        itemIds: ["item1", "item6", "item4"],
      },
    ],
    goodAgainstHeroIds: ["hero1"],
    weakAgainstHeroIds: ["hero3"],
    guideVideos: [],
    heartsCount: 985,
  },
  {
    id: "hero3",
    name: { ar: "ليرا", en: "Lyra" },
    role: { ar: "رامي", en: "Marksman" },
    lane: { ar: "المسار الذهبي", en: "Gold Lane" },
    image_url: "https://picsum.photos/seed/hero3/150",
    full_image_url: "https://picsum.photos/seed/hero3-full/400/600",
    description: {
      ar: "رامية دقيقة تعتمد على المدى الطويل لإسقاط أعدائها.",
      en: "A precise marksman who relies on long range to take down her foes.",
    },
    playstyleGuide: {
      ar: "حافظ على مسافتك واستخدم سرعتك لتجنب الخطر.",
      en: "Keep your distance and use your speed to avoid danger.",
    },
    skills: [],
    combo: [],
    recommendedSpellIds: ["spell1", "spell3"],
    builds: [
      {
        name: { ar: "بناء سرعة الهجوم", en: "Attack Speed Build" },
        itemIds: ["item6", "item1", "item4"],
      },
    ],
    goodAgainstHeroIds: ["hero2", "hero4"],
    weakAgainstHeroIds: ["hero1"],
    guideVideos: [],
    heartsCount: 2100,
  },
  {
    id: "hero4",
    name: { ar: "بروتوس", en: "Brutus" },
    role: { ar: "مدرع", en: "Tank" },
    lane: { ar: "التجوال (دعم)", en: "Roam" },
    image_url: "https://picsum.photos/seed/hero4/150",
    full_image_url: "https://picsum.photos/seed/hero4-full/400/600",
    description: {
      ar: "درع منيع يحمي فريقه ويقود الهجوم.",
      en: "An impenetrable shield who protects his team and initiates the charge.",
    },
    playstyleGuide: {
      ar: "كن دائمًا في المقدمة لامتصاص الضرر وحماية زملائك.",
      en: "Always be in the front line to absorb damage and protect your teammates.",
    },
    skills: [],
    combo: [],
    recommendedSpellIds: ["spell3"],
    builds: [
      {
        name: { ar: "بناء الدفاع الكامل", en: "Full Defense Build" },
        itemIds: ["item3", "item4"],
      },
    ],
    goodAgainstHeroIds: ["hero1"],
    weakAgainstHeroIds: [],
    guideVideos: [],
    heartsCount: 1850,
  },
];

// 4. بيانات التعويذات الوهمية (تبقى كما هي)
export const DUMMY_SPELLS: Spell[] = [
  {
    id: "spell1",
    name: { ar: "إلهام", en: "Inspire" },
    image_url: "https://picsum.photos/seed/spell1/100",
    cooldown: "60.0",
    summary: { ar: "يعزز الهجمات الأساسية", en: "Enhance Basic Attacks" },
    description: {
      ar: "في الـ 5 ثواني القادمة، يعزز الهجوم الأساسي حتى 8 مرات: يزيد من سرعة الهجوم بنسبة 55% ويتجاهل 8 من الدفاع الجسدي للهدف.",
      en: "In the next 5s, enhances Basic Attack up to 8 times: Increases Attack Speed by 55% and ignores 8 Physical Defense of the target.",
    },
  },
  {
    id: "spell2",
    name: { ar: "عقاب", en: "Retribution" },
    image_url: "https://picsum.photos/seed/spell2/100",
    cooldown: "35.0",
    summary: { ar: "يسرّع من قتل وحوش الغابة", en: "Speeds up jungling" },
    description: {
      ar: "يلحق ضررًا حقيقيًا بوحوش الغابة أو الـ Minions القريبين. يمكن استخدامه على الأبطال لتبطئتهم.",
      en: "Deals True Damage to nearby creeps or minions. Can be used on heroes to slow them.",
    },
  },
  {
    id: "spell3",
    name: { ar: "وميض", en: "Flicker" },
    image_url: "https://picsum.photos/seed/spell3/100",
    cooldown: "120.0",
    summary: { ar: "الانتقال لمسافة قصيرة", en: "Teleport a short distance" },
    description: {
      ar: "ينتقل مسافة معينة في الاتجاه المحدد. بعد الانتقال، تحصل على زيادة طفيفة في الدفاع لمدة ثانية.",
      en: "Teleports a certain distance in a specified direction. For 1s after teleporting, gains a small amount of Physical & Magic Defense.",
    },
  },
];

// في نهاية ملف src/data/dummyData.ts

// --- واجهات جديدة للـ Emblems ---
export interface Talent {
  id: string;
  emblemId: string;
  tier: number;
  name: { ar: string; en: string };
  benefits: { ar: string; en: string };
  description?: { ar: string; en: string };
  cooldown?: string;
  icon_url: string;
}

export interface EmblemAttribute {
  name: string;
  value: string;
}

export interface Emblem {
  id: string;
  name: { ar: string; en: string };
  icon_url: string;
  attributes: EmblemAttribute[];
}

// --- بيانات وهمية جديدة ---
export const DUMMY_EMBLEMS: Emblem[] = [
  {
    id: "mage_emblem",
    name: { ar: "شعار الساحر", en: "Mage Emblem" },
    icon_url: "https://picsum.photos/seed/mage_emblem/100",
    attributes: [
      { name: "Magic Power", value: "+30" },
      { name: "Cooldown Reduction", value: "+5%" },
      { name: "Magic Penetration", value: "+8" },
    ],
  },
  {
    id: "assassin_emblem",
    name: { ar: "شعار القاتل", en: "Assassin Emblem" },
    icon_url: "https://picsum.photos/seed/assassin_emblem/100",
    attributes: [
      { name: "Adaptive Penetration", value: "+14" },
      { name: "Adaptive Attack", value: "+10" },
      { name: "Movement Speed", value: "+3%" },
    ],
  },
];

export const DUMMY_TALENTS: Talent[] = [
  // Mage Talents
  {
    id: "inspire_mage",
    emblemId: "mage_emblem",
    tier: 1,
    name: { ar: "إلهام", en: "Inspire" },
    benefits: {
      ar: "الحصول على 5% تقليل فترة تهدئة",
      en: "Gain 5% extra Cooldown Reduction",
    },
    icon_url: "https://picsum.photos/seed/inspire_mage/80",
  },
  {
    id: "bargain_hunter",
    emblemId: "mage_emblem",
    tier: 2,
    name: { ar: "صياد الصفقات", en: "Bargain Hunter" },
    benefits: { ar: "تقليل تكلفة المعدات", en: "Reduce Equipment Cost" },
    description: {
      ar: "يمكن شراء المعدات بـ 95% من سعرها.",
      en: "Equipment can be purchased at 95% of their price.",
    },
    icon_url: "https://picsum.photos/seed/bargain_hunter/80",
  },
  {
    id: "lethal_ignition",
    emblemId: "mage_emblem",
    tier: 3,
    name: { ar: "الإشعال القاتل", en: "Lethal Ignition" },
    benefits: {
      ar: "ضرر إضافي عند الضربات المتعددة",
      en: "Extra Damage on Multi-Hits",
    },
    description: {
      ar: "إلحاق ضرر كبير 3 مرات يسبب حرقًا إضافيًا.",
      en: "Dealing high damage 3 times scorches the target.",
    },
    cooldown: "15s",
    icon_url: "https://picsum.photos/seed/lethal_ignition/80",
  },

  // Assassin Talents
  {
    id: "rupture",
    emblemId: "assassin_emblem",
    tier: 1,
    name: { ar: "تمزق", en: "Rupture" },
    benefits: {
      ar: "الحصول على 5 اختراق متكيف",
      en: "Gain 5 Adaptive Penetration",
    },
    icon_url: "https://picsum.photos/seed/rupture/80",
  },
  {
    id: "master_assassin",
    emblemId: "assassin_emblem",
    tier: 2,
    name: { ar: "القاتل المحترف", en: "Master Assassin" },
    benefits: {
      ar: "زيادة الضرر على الأبطال المنفردين",
      en: "Increase Damage to Lone Heroes",
    },
    description: {
      ar: "يزداد الضرر بنسبة 7% إذا كان هناك عدو واحد فقط بالجوار.",
      en: "Damage increased by 7% if only one enemy is nearby.",
    },
    icon_url: "https://picsum.photos/seed/master_assassin/80",
  },
  {
    id: "killing_spree",
    emblemId: "assassin_emblem",
    tier: 3,
    name: { ar: "فورة قتل", en: "Killing Spree" },
    benefits: {
      ar: "تجديد صحة وسرعة حركة بعد القتل",
      en: "Regen and Speed Up After Kill",
    },
    description: {
      ar: "قتل بطل يستعيد 15% من الصحة ويزيد سرعة الحركة 20%.",
      en: "Killing a hero restores 15% HP and grants 20% Movement Speed.",
    },
    cooldown: "3s",
    icon_url: "https://picsum.photos/seed/killing_spree/80",
  },
];
