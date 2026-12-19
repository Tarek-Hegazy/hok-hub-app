import React, { useMemo } from "react";
import { View, Text, StyleSheet, I18nManager } from "react-native";

import { APP_FONT } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { Ionicons } from "@expo/vector-icons";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import SectionHead from "../shared/SectionHead";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  activeSkill: Equipment["active_skill"];
}

export default function EquipmentActiveSkill({ activeSkill }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!activeSkill) {
    return null;
  }

  return (
    <View style={styles.container}>
      <SectionHead title="المهارة النشطة" />

      <View style={styles.stack}>
        <View style={styles.skillCard}>
          <View style={styles.ring}>
            <Ionicons name="flash-outline" size={22} color={theme.goldBright} />
          </View>

          <View style={styles.info}>
            <View style={styles.nameRow}>
              <Text style={styles.skillName} numberOfLines={1}>
                {decodeUnicodeEscapes(activeSkill.name?.ar)}
              </Text>

              {!!activeSkill.cooldown && (
                <View style={styles.cooldownBadge}>
                  <Text style={styles.cooldownText}>
                    {decodeUnicodeEscapes(activeSkill.cooldown)} ث
                  </Text>
                </View>
              )}
            </View>

            <Text style={styles.skillDescription}>
              {decodeUnicodeEscapes(activeSkill.description?.ar)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 2 },

    stack: { paddingHorizontal: 14 },

    skillCard: {
      flexDirection: I18nManager.isRTL ? "row-reverse" : "row",
      alignItems: "center",
      gap: 9,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.tile,
      paddingHorizontal: 11,
      paddingVertical: 10,
    },

    ring: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.pill,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.control,
      borderColor: theme.goldBorder,
      backgroundColor: theme.backgroundSecondary,
    },

    info: { flex: 1, minWidth: 0 },

    nameRow: {
      flexDirection: I18nManager.isRTL ? "row-reverse" : "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },

    skillName: {
      flexShrink: 1,
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      lineHeight: 19,
      color: theme.textPrimary,
    },

    skillDescription: {
      marginTop: 1,
      fontFamily: APP_FONT.medium,
      fontSize: 11,
      lineHeight: 16,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },

    cooldownBadge: {
      paddingHorizontal: 8,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.goldWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },

    cooldownText: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      lineHeight: 18,
      color: theme.goldBright,
    },
  });
