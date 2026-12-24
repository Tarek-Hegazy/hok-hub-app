// src/screens/counter/CounterVersusPickerScreen.tsx
//
// «المواجهة» — شاشة مستقلة: تيمك وتيم الخصم مع بعض (خمس مسارات لكل واحد).
// نفس مكوّن الاختيار المشترك، بوضع ثابت «فريقين»، ومن غير أي تبويب جوه الشاشة.

import React from "react";
import CounterPickerScreen from "./CounterPickerScreen";

export default function CounterVersusPickerScreen() {
  return <CounterPickerScreen mode="two" />;
}
