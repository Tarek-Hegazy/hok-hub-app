// أسماء المصادر ممنوعة في أي نص بيظهر للمستخدم (قرار طارق ٢٥ ديسمبر).
// المصدر بيفضل في أعمدة البيانات، ومابيتكتبش في الجملة اللي بتتعرض على الشاشة.
const fs = require("fs");
const path = require("path");

const TOKENS = [
  "hokmeta",
  "hokstats",
  "hub-game",
  "hokbuild",
  "pvp.qq",
  "حسب بيانات",
  "حسب مصدر",
  "مصدر اللعبة",
  "صفحة مواجهات",
];

// بنشيل التعليقات قبل الفحص: أسماء المصادر مسموحة في الكود والتوثيق، ممنوعة
// في النص اللي بيتعرض بس.
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("أسماء المصادر", () => {
  test("مفيش اسم مصدر في أي نص داخل src", () => {
    const root = path.join(__dirname, "..", "src");
    const offenders = [];
    for (const file of walk(root)) {
      const text = stripComments(fs.readFileSync(file, "utf8"));
      for (const token of TOKENS) {
        if (text.toLowerCase().includes(token.toLowerCase())) {
          offenders.push(`${path.relative(root, file)}: ${token}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  test("مولّد الأسباب في السحب مابيكتبش اسم مصدر", () => {
    const file = path.join(__dirname, "..", "sync", "hero_matchups.py");
    const source = fs.readFileSync(file, "utf8");
    const start = source.indexOf("def build_reason(");
    const end = source.indexOf("\ndef ", start + 10);
    const builder = source.slice(start, end === -1 ? undefined : end);
    expect(start).toBeGreaterThan(-1);
    for (const token of TOKENS) {
      expect(builder.toLowerCase()).not.toContain(token.toLowerCase());
    }
  });
});
