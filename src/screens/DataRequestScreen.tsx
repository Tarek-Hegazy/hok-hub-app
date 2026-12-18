// src/screens/DataRequestScreen.tsx
//
// «اطلب نسخة من بياناتك»: السياسة بتوعد بخدمة نسخة من البيانات، والزرار مكانه
// في تاب «الخصوصية» جوه إعدادات الحساب. الطلب بيتحفظ في user_feedback بفئة
// data_request، والأدمن بيرد على إيميل التواصل اللي المستخدم بيتركه.

import React from "react";
import FeedbackFormScreen from "../components/shared/FeedbackFormScreen";

export default function DataRequestScreen() {
  return (
    <FeedbackFormScreen
      category="data_request"
      title="طلب نسخة من بياناتك"
      description="اكتب إيميل التواصل اللي تحب نبعتلك عليه نسخة من بيانات حسابك (الملف الشخصي، الفرق، الرسائل، ونشاطك في التطبيق). الطلب بيوصل للإدارة وبيتنفذ يدويًا، فممكن ياخد لحد ٣٠ يوم."
      submitLabel="إرسال الطلب"
    />
  );
}
