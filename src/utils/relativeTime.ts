// وقت نسبي بالعربي لكروت البوستات: «الآن»، «منذ ٥ دقائق»، «منذ ٣ ساعات»،
// «منذ يومين»، وبعد أسبوع بندخل على الأسابيع («منذ أسبوع»، «منذ ٣ أسابيع»)،
// وبعد شهر على الشهور، وبعد سنة على التاريخ نفسه.
//
// الصيغ العربية: 1 مفرد، 2 مثنى، 3-10 جمع («أيام/أسابيع/أشهر»)، 11+ مفرد
// منصوب («يومًا/أسبوعًا/شهرًا») — عشان مايتكتبش «منذ ١١ أيام».

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

function arabicNumber(value: number): string {
  return value.toLocaleString("ar-EG", { maximumFractionDigits: 0 });
}

/** بيختار صيغة الجمع الصح حسب الرقم. */
function plural(count: number, one: string, two: string, few: string, many: string): string {
  if (count === 1) return one;
  if (count === 2) return two;
  if (count >= 3 && count <= 10) return `${arabicNumber(count)} ${few}`;
  return `${arabicNumber(count)} ${many}`;
}

/** «منذ …» لو الوقت فات، أو «الآن» لو لسه، أو التاريخ لو أقدم من سنة. */
export function relativeArabic(iso: string | null | undefined): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  if (diff < MINUTE) return "الآن";
  if (diff < HOUR) {
    const minutes = Math.floor(diff / MINUTE);
    return `منذ ${plural(minutes, "دقيقة", "دقيقتين", "دقائق", "دقيقة")}`;
  }
  if (diff < DAY) {
    const hours = Math.floor(diff / HOUR);
    return `منذ ${plural(hours, "ساعة", "ساعتين", "ساعات", "ساعة")}`;
  }
  if (diff < WEEK) {
    const days = Math.floor(diff / DAY);
    return `منذ ${plural(days, "يوم", "يومين", "أيام", "يومًا")}`;
  }
  if (diff < MONTH) {
    const weeks = Math.floor(diff / WEEK);
    return `منذ ${plural(weeks, "أسبوع", "أسبوعين", "أسابيع", "أسبوعًا")}`;
  }
  if (diff < YEAR) {
    const months = Math.floor(diff / MONTH);
    return `منذ ${plural(months, "شهر", "شهرين", "أشهر", "شهرًا")}`;
  }
  return new Date(then).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
}
