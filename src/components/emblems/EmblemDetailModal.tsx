import React, { useMemo } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Pressable,
} from "react-native";
import { useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import { TYPOGRAPHY } from "../../theme/typography";
import ImageWithFallback from "../shared/ImageWithFallback";
import { RootState } from "../../store/store";
import { Emblem } from "../../store/slices/emblemsSlice";
import { Talent } from "../../store/slices/talentsSlice";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

type RecommendedArcana = {
  red?: string[];
  blue?: string[];
  green?: string[];
};

interface Props {
  emblem: Emblem | null;
  onClose: () => void;
}

const HEADER_HEIGHT = 96;

export default function EmblemDetailModal({ emblem, onClose }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const allTalents = useSelector((state: RootState) => state.talents.data);

  const getArcana = (ids: string[] = []) =>
    ids
      .map((id) => allTalents.find((t) => t.id === id))
      .filter(Boolean) as Talent[];

  if (!emblem) return null;
  const recommended = (emblem.recommended_arcana as RecommendedArcana) || {};

  const redArcana = getArcana(recommended.red);

  const blueArcana = getArcana(recommended.blue);

  const greenArcana = getArcana(recommended.green);

  const renderArcana = (talent: Talent) => (
    <View key={talent.id} style={styles.arcanaCard}>
      <ImageWithFallback uri={talent.icon_url} style={styles.arcanaIcon} />

      <Text style={styles.arcanaName}>{talent.name?.ar}</Text>
    </View>
  );

  return (
    <Modal
      visible={!!emblem}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <SafeAreaView style={styles.safeArea}>
          {/* تم استخدام الهيكل اللي الاسكرول فيه شغال */}
          <Pressable style={styles.modalContainer}>
            <View style={styles.header}>
              <View style={styles.iconWrapper}>
                <ImageWithFallback
                  uri={emblem.role_icon}
                  style={styles.emblemImage}
                />
              </View>
              <View style={styles.headerText}>
                <Text style={{ ...TYPOGRAPHY.h3, color: theme.textHighlight }}>
                  {emblem.name?.ar}
                </Text>
                <Text style={styles.englishName}>{emblem.name?.en}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons
                name="close-outline"
                size={32}
                color={theme.textSecondary}
              />
            </TouchableOpacity>
            <ScrollView
              showsVerticalScrollIndicator={false}
              bounces={false}
              contentContainerStyle={{
                paddingTop: HEADER_HEIGHT,
                paddingHorizontal: 14,
                paddingBottom: 16,
                flexGrow: 1,
              }}
            >
              <Text style={styles.summary}>{emblem.summary?.ar}</Text>

              <Text style={styles.description}>{emblem.description?.ar}</Text>

              <View
                style={[
                  styles.sectionCard,
                  { borderColor: "#DC2626" }, // الأحمر
                ]}
              >
                {/* <View
                  style={[
                    styles.colorBadge,
                    { backgroundColor: "rgba(220,38,38,0.15)" },
                  ]}
                >
                  <Text style={[styles.colorBadgeText, { color: "#DC2626" }]}>
                    الأركانا الحمراء
                  </Text>
                </View> */}
                <Text style={styles.sectionDescription}>
                  {emblem.red_description?.ar}
                </Text>
                <View style={styles.arcanaGrid}>
                  {redArcana.map(renderArcana)}
                </View>
              </View>

              <View
                style={[
                  styles.sectionCard,
                  { borderColor: "#2563EB" }, // الأحمر
                ]}
              >
                {/* <View
                  style={[
                    styles.colorBadge,
                    { backgroundColor: "rgba(220,38,38,0.15)" },
                  ]}
                >
                  <Text style={[styles.colorBadgeText, { color: "#2563EB" }]}>
                    الأركانا الزرقاء
                  </Text>
                </View> */}
                <Text style={styles.sectionDescription}>
                  {emblem.blue_description?.ar}
                </Text>
                <View style={styles.arcanaGrid}>
                  {blueArcana.map(renderArcana)}
                </View>
              </View>

              <View
                style={[
                  styles.sectionCard,
                  { borderColor: "#16A34A" }, // الأحمر
                ]}
              >
                {/* <View
                  style={[
                    styles.colorBadge,
                    { backgroundColor: "rgba(220,38,38,0.15)" },
                  ]}
                >
                  <Text style={[styles.colorBadgeText, { color: "#16A34A" }]}>
                    الأركانا الخضراء
                  </Text>
                </View> */}
                <Text style={styles.sectionDescription}>
                  {emblem.green_description?.ar}
                </Text>
                <View style={styles.arcanaGrid}>
                  {greenArcana.map(renderArcana)}
                </View>
              </View>
            </ScrollView>
          </Pressable>
        </SafeAreaView>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.85)",
      justifyContent: "center",
      alignItems: "center",
    },
    safeArea: {
      flex: 1,
      width: "100%",
      justifyContent: "center",
      alignItems: "center",
    },
    modalContainer: {
      width: "92%",
      maxHeight: "82%",

      backgroundColor: theme.navbar,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: 12,

      overflow: "hidden",
    },
    closeButton: { position: "absolute", top: 0, right: 0, zIndex: 10 },
    header: {
      position: "absolute",

      top: 0,
      left: 0,
      right: 0,

      zIndex: 5,

      flexDirection: "row-reverse",
      alignItems: "center",

      paddingHorizontal: 14,
      paddingVertical: 12,

      backgroundColor: theme.navbar,

      height: 80,

      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },
    iconWrapper: {
      width: 58,
      height: 58,

      borderRadius: 29,

      backgroundColor: theme.surface,

      borderWidth: 1.5,
      borderColor: theme.border,

      justifyContent: "center",
      alignItems: "center",
      marginRight: 10,
    },
    emblemImage: {
      width: 38,
      height: 38,
    },
    headerText: { flex: 1, marginRight: 10 },
    englishName: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      // fontSize: 14,
    },
    summary: {
      ...TYPOGRAPHY.caption,
      color: theme.textHighlight,
      marginBottom: 6,
    },

    description: {
      ...TYPOGRAPHY.chip,
      color: theme.textSecondary,
      lineHeight: 16,
      marginBottom: 10,
    },

    section: {
      marginBottom: 10,
    },

    // sectionTitle: {
    //   ...TYPOGRAPHY.caption,

    //   color: theme.textHighlight,

    //   marginBottom: 4,

    //   borderBottomWidth: 1,
    //   borderBottomColor: theme.separator,

    //   paddingBottom: 3,
    // },

    sectionDescription: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,

      lineHeight: 16,

      marginBottom: 10,
    },

    arcanaGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "flex-start",
    },

    arcanaCard: {
      width: "23%",

      alignItems: "center",

      paddingVertical: 4,

      borderRadius: 12,

      backgroundColor: theme.surface,

      // borderWidth: 1,
      borderColor: theme.border,
    },

    arcanaIcon: {
      width: 32,
      height: 32,

      borderRadius: 18,

      marginBottom: 6,
    },

    arcanaName: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,

      textAlign: "center",
    },
    sectionCard: {
      backgroundColor: theme.surface,

      borderWidth: 1,

      borderRadius: 16,

      padding: 12,

      marginBottom: 12,
    },

    colorBadge: {
      alignSelf: "flex-start",

      paddingHorizontal: 10,
      paddingVertical: 4,

      borderRadius: 999,

      marginBottom: 8,
    },

    colorBadgeText: {
      ...TYPOGRAPHY.chip,
    },
  });
