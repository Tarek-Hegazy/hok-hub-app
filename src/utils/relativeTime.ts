// وقت نسبي بالعربي لكروت البوستات: «الآن»، «منذ ٥ دقائق»، «منذ ٣ ساعات»،
// «منذ يومين»، وبعد شهر بنعرض التاريخ نفسه لأنه أوضح من رقم كبير.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function arabicNumber(value: number): string {
  return value.toLocaleString("ar-EG", { maximumFractionDigits: 0 });
}

/** «منذ …» لو الوقت فات، أو «الآن» لو لسه، أو التاريخ لو أقدم من شهر. */
export function relativeArabic(iso: string | null | undefined): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  if (diff < MINUTE) return "الآن";
  if (diff < HOUR) {
    const minutes = Math.floor(diff / MINUTE);
    return minutes === 1 ? "منذ دقيقة" : `منذ ${arabicNumber(minutes)} دقائق`;
  }
  if (diff < DAY) {
    const hours = Math.floor(diff / HOUR);
    return hours === 1 ? "منذ ساعة" : hours === 2 ? "منذ ساعتين" : `منذ ${arabicNumber(hours)} ساعات`;
  }
  if (diff < 30 * DAY) {
    const days = Math.floor(diff / DAY);
    return days === 1 ? "منذ يوم" : days === 2 ? "منذ يومين" : `منذ ${arabicNumber(days)} أيام`;
  }
  return new Date(then).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
}
