// src/lib/topUpLinks.ts
//
// مصدر واحد لكل روابط الشحن. أي تعديل على موقع أو رابط بيحصل هنا بس.
//
// قواعد ثابتة (قرار طارق 21 ديسمبر، بعد التحقق):
// - مفيش أي شراء أو دفع جوه التطبيق: الزرار بيفتح الموقع في المتصفح الخارجي.
// - مفيش أي حاجة عن بيع أو عرض الحسابات هنا.
// - **مفيش لوجوهات**: شروط Midasbuy وRazer بتمنع استخدام العلامة من غير موافقة
//   كتابية، فالاسم بيتكتب كنص عادي بس.
// - طرق الدفع المكتوبة هي المؤكدة على الصفحة المصرية بس — مفيش أي إضافة من غير
//   تحقق.

export type TopUpSite = {
  id: string;
  /** الاسم زي ما بيتكتب في الموقع الرسمي (نص عادي، مش لوجو). */
  name: string;
  /** سطر واحد يشرح الموقع. */
  description: string;
  /** رابط الموقع الرسمي (بيتفتح في المتصفح الخارجي). */
  url: string;
  /** طرق الدفع المؤكدة على الصفحة المصرية. */
  payments: string[];
};

export const TOP_UP_SITES: TopUpSite[] = [
  {
    id: "midasbuy",
    name: "Midasbuy",
    description: "المتجر الرسمي لتينسنت — متاح لمصر والأسعار بالجنيه",
    url: "https://www.midasbuy.com/midasbuy/eg/buy/hok",
    payments: [
      "Credit / Debit / Prepaid Card",
      "Vodafone Cash",
      "Orange Cash",
      "Etisalat Cash",
      "Fawry",
    ],
  },
  {
    id: "codashop",
    name: "Codashop",
    description: "شحن مباشر بالـID من غير تسجيل دخول — متاح لمصر",
    url: "https://www.codashop.com/en-eg/honor-of-kings",
    payments: ["Card Payment (Visa / Mastercard)"],
  },
];

/** الموزعين المعتمدين — فاضية لحد ما نراجع أي موزّع. */
export const TOP_UP_DISTRIBUTORS: {
  id: string;
  name: string;
  description: string;
  url: string;
  payments: string[];
}[] = [];

/** السطر اللي لازم يظهر في أي شاشة بتتكلم عن الشحن. */
export const TENcent_DISCLAIMER = "تطبيق مجتمع غير رسمي وغير تابع لـ Tencent";
