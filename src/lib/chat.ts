// src/lib/chat.ts
//
// ترتيب رسايل الشات: السيرفر بيرجّعها تنازليًا (الأحدث الأول) عشان يجيب آخر
// ٢٠٠، والشاشة بتعرضها من الأقدم للأحدث. الدالة دي بتعمل العكس وبتشيل أي
// تكرار في نفس الصفحة (ممكن يحصل لو رسالة اتكتبت في نفس اللحظة بين صفحتين).

export interface ChatRow {
  id: string;
  created_at: string;
}

export function orderMessagesAscending<T extends ChatRow>(rows: T[] | null | undefined): T[] {
  const list = (rows ?? []).slice().reverse();
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of list) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
  }
  return out;
}
