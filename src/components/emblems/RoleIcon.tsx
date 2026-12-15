import React from "react";
import { Image, ImageStyle, StyleProp, View } from "react-native";

const ICONS: Record<string, any> = {
  fighter: require("../../assets/images/roles/fighter.png"),
  jungler: require("../../assets/images/roles/jungler.png"),
  mage: require("../../assets/images/roles/mage.png"),
  roamer: require("../../assets/images/roles/roamer.png"),
  marksman: require("../../assets/images/roles/marksman.png"),
};

export function roleIconKey(rawName: string): string {
  const name = rawName.replace(/[\u064B-\u0652\u0640]/g, "");
  if (name.includes("ساحر")) return "mage";
  if (name.includes("رامي") || name.includes("قناص")) return "marksman";
  if (name.includes("مقاتل")) return "fighter";
  if (name.includes("سفاح") || name.includes("قاتل")) return "jungler";
  return "roamer";
}

export default function RoleIcon({ name, style }: { name: string; style?: StyleProp<ImageStyle> }) {
  return (
    <View style={[style, { backgroundColor: "#14213D", borderRadius: 999, alignItems: "center", justifyContent: "center", overflow: "hidden" }]}>
      <Image source={ICONS[roleIconKey(name)]} style={{ width: "78%", height: "78%" }} resizeMode="contain" />
    </View>
  );
}
