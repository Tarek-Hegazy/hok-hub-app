import React from "react";
import { Image, ImageSourcePropType, ImageStyle, StyleProp, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";

const ICONS: Record<string, ImageSourcePropType> = {
  fighter: require("../../assets/images/roles/fighter.webp"),
  jungler: require("../../assets/images/roles/jungler.webp"),
  mage: require("../../assets/images/roles/mage.webp"),
  marksman: require("../../assets/images/roles/marksman.webp"),
  roamer: require("../../assets/images/roles/roamer.webp"),
};

/**
 * أيقونات الأركانا الخمسة موجودة في المشروع كأصول محلية (30×30) ومسمّاة بنفس
 * أسماء صفوف الأركانا في الداتا: assassin / fighter / mage / marksman / tank.
 * الصفوف دي icon_url بتاعها «null» نص، فبنستخدم الملف المحلي بدلها.
 */
const ARCANA_ICONS: Record<string, ImageSourcePropType> = {
  assassin: require("../../assets/icons/roles/assassin.png"),
  fighter: require("../../assets/icons/roles/fighter.png"),
  mage: require("../../assets/icons/roles/mage.png"),
  marksman: require("../../assets/icons/roles/marksman.png"),
  tank: require("../../assets/icons/roles/tank.png"),
};

export function roleIconKey(rawName: string): string {
  const name = rawName.replace(/[\u064B-\u0652\u0640]/g, "");
  if (name.includes("ساحر")) return "mage";
  if (name.includes("رامي") || name.includes("قناص")) return "marksman";
  if (name.includes("مقاتل")) return "fighter";
  if (name.includes("سفاح") || name.includes("قاتل")) return "jungler";
  return "roamer";
}

/** يحوّل id صف الأركانا (assassin_arcana) لمفتاح الأيقونة المحلية، أو null. */
export function arcanaIconKey(rawId?: string | null): string | null {
  if (!rawId) return null;
  const key = rawId
    .trim()
    .toLowerCase()
    .replace(/_arcana$/, "");
  return ARCANA_ICONS[key] ? key : null;
}

export default function RoleIcon({
  name,
  id,
  style,
}: {
  name: string;
  id?: string | null;
  style?: StyleProp<ImageStyle>;
}) {
  const { theme } = useTheme();
  const arcanaKey = arcanaIconKey(id);
  const source = arcanaKey ? ARCANA_ICONS[arcanaKey] : ICONS[roleIconKey(name)];
  return (
    <View
      style={[
        style,
        {
          backgroundColor: theme.inkNavy,
          borderRadius: 999,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        },
      ]}
    >
      <Image source={source} style={{ width: "78%", height: "78%" }} resizeMode="contain" />
    </View>
  );
}
