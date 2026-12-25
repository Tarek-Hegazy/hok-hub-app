// src/lib/laneIcons.ts
//
// أيقونات المسارات الرسمية من موقع اللعبة (hok.qq.com / honorofkings.com):
// 68×53 RGBA، سيلويت أبيض. بنستخدمها زي ما هي مصغّرة (مفيش نسخة 2x أصلًا).
// الـ-active للخانة المختارة/المليانة، والأساسية للفاضية.

import { ImageSourcePropType } from "react-native";

export type LaneArtKey = "clash" | "jungle" | "mid" | "farm" | "roam";

export const LANE_ART: Record<
  LaneArtKey,
  { base: ImageSourcePropType; active: ImageSourcePropType }
> = {
  clash: {
    base: require("../assets/images/lanes/clash.png"),
    active: require("../assets/images/lanes/clash-active.png"),
  },
  jungle: {
    base: require("../assets/images/lanes/jungle.png"),
    active: require("../assets/images/lanes/jungle-active.png"),
  },
  mid: {
    base: require("../assets/images/lanes/mid.png"),
    active: require("../assets/images/lanes/mid-active.png"),
  },
  farm: {
    base: require("../assets/images/lanes/farm.png"),
    active: require("../assets/images/lanes/farm-active.png"),
  },
  roam: {
    base: require("../assets/images/lanes/roam.png"),
    active: require("../assets/images/lanes/roam-active.png"),
  },
};
