// src/screens/counter/CounterTeamScreen.tsx
//
// «كونتر التيم» — شاشة مستقلة: اختيار تيم الخصم بس (خمس مسارات، تيم واحد).
// نفس مكوّن الاختيار المشترك، بس بوضع ثابت: مفيش تبويب «تيم واحد / فريقين»
// جوه الشاشة (قرار طارق ٢٤ ديسمبر: كل أداة ليها شاشتها وعنوانها).

import React from "react";
import CounterPickerScreen from "./CounterPickerScreen";

export default function CounterTeamScreen() {
  return <CounterPickerScreen mode="one" />;
}
