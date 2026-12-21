// يحوّل ملفات .b64 (الصور المخزنة كنص) لملفات صور حقيقية قبل البناء.
// مهم: أي مصدر مش موجود بيتخطى بتحذير بدل ما يوقف البناء — الشعار بقى ملف
// حقيقي (assets/logo.png) فمش محتاج تفكيك، وباقي الصور متسجلة في الريبو
// أصلًا، والسكربت ده طبقة احتياطية لإعادة التوليد.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function decode(srcRel, outRel) {
  const src = path.join(root, srcRel);
  if (!fs.existsSync(src)) {
    console.warn(`[decode] skipped (missing source): ${srcRel}`);
    return;
  }
  // الملف الحقيقي في الريبو هو المصدر المعتمد. السكربت ده طبقة احتياطية
  // لإعادة توليد صورة ناقصة بس، وعمره ما يكتب فوق صورة موجودة — قبل كده كان
  // بيغطي الأرت المعتمد بنسخة .b64 قديمة، فالبرفيو كان بيطلع صور قديمة
  // والبناء المحلي بيطلع الصح.
  if (fs.existsSync(path.join(root, outRel))) {
    console.log(`[decode] kept existing ${outRel}`);
    return;
  }
  try {
    const buf = Buffer.from(fs.readFileSync(src, "utf8").trim(), "base64");
    const out = path.join(root, outRel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf);
    console.log(`[decode] ${srcRel} -> ${outRel} (${buf.length} bytes)`);
  } catch (error) {
    console.warn(`[decode] skipped (${srcRel}): ${error.message}`);
  }
}

const groups = [
  [
    "assets/roles",
    "src/assets/images/roles",
    "webp",
    ["fighter", "jungler", "mage", "roamer", "marksman"],
  ],
  // الكروت اللي اتحولت WebP، واللي فضلت JPG لأن الـWebP بتاعها مش أصغر.
  [
    "assets/cards",
    "src/assets/images/cards",
    "webp",
    ["heroes", "items", "emblems", "spells", "codes"],
  ],
  [
    "assets/cards",
    "src/assets/images/cards",
    "jpg",
    ["tier", "compare", "season"],
  ],
  ["assets/icons", "src/assets/images/icons", "webp", ["flash", "home", "charge", "events"]],
  [
    "assets/carousel",
    "src/assets/images/carousel",
    "webp",
    ["slide1_updates", "slide2_vote", "slide3_community"],
  ],
];

for (const [srcDir, outDir, ext, names] of groups) {
  for (const name of names) {
    decode(`${srcDir}/${name}.b64`, `${outDir}/${name}.${ext}`);
  }
}

console.log("decode-logo: done");
