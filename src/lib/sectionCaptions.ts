// src/lib/sectionCaptions.ts
//
// وصف كارت القسم في الرئيسية لازم يفضل سطر واحد. جملتين منهم كانوا أطول من
// إنهم يعدّوا في سطر على ٣٦٠dp، فبقوا أقصر بنفس النبرة (طلب طارق ٢٣ ديسمبر).
// الداتا في جدول sections لسه فيها النص الطويل؛ الخريطة دي بتتغلّب عليه عشان
// الشكل يبقى ثابت مهما كان النص المخزّن.

export const SHORT_SECTION_CAPTIONS: Record<string, string> = {
  heroes: "تعرف على الأبطال",
  spells: "اختر تعويذاتك",
};

export const sectionCaption = (key: string, fallback: string): string =>
  SHORT_SECTION_CAPTIONS[key] ?? fallback;
