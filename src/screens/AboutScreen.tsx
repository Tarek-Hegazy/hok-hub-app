import React from "react";
import StaticArabicPage from "../components/shared/StaticArabicPage";

export default function AboutScreen() {
  return (
    <StaticArabicPage
      title="عن التطبيق"
      introduction="HOK Hub تطبيق عربي مستقل لمرافقة لاعبي Honor of Kings، ويوفر أدوات ومعلومات تساعد على استكشاف محتوى اللعبة."
      sections={[
        {
          title: "تطبيق مستقل",
          body: "HOK Hub غير تابع لشركة Tencent أو Level Infinite أو معتمد منهما. أسماء اللعبة وشعاراتها وعلاماتها التجارية مملوكة لأصحابها.",
        },
        {
          title: "المحتوى والميزات",
          body: "قد يعرض التطبيق معلومات عن الأبطال والتجهيزات والتعويذات والتصويت المجتمعي. قد تتغير بيانات اللعبة، لذلك لا نضمن أن كل معلومة تعكس أحدث تحديث رسمي.",
        },
        {
          title: "الحساب والبيانات",
          body: "تُستخدم بيانات الحساب والملف الشخصي والاختيارات التي تحفظها لتشغيل ميزات التطبيق ومزامنتها. تواصل معنا من صفحة التواصل للاستفسار عن بياناتك أو طلب المساعدة.",
        },
      ]}
    />
  );
}
