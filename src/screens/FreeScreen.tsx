// «الشاشة الحرّة»: بلوكات جاية من الجدول بالترتيب اللي الأدمن حدده — صورة، نص،
// شارة، أو زرار بلينك. مفيش محتوى مكتوب في الكود؛ لو مفيش بلوكات ظاهرة الشاشة
// بتقول كده بهدوء بدل ما تعرض فراغ.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../theme/layout";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import CustomHeader from "../components/shared/CustomHeader";
import { FreeBlock, fetchFreeBlocks } from "../services/freeScreen";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";

export default function FreeScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [blocks, setBlocks] = useState<FreeBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const isConnected = useNetworkStatus();

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setBlocks(await fetchFreeBlocks());
    } catch {
      setBlocks([]);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openLink = (url: string | null) => {
    if (!url) return;
    if (/^https?:\/\//i.test(url)) void Linking.openURL(url);
  };

  return (
    <View style={styles.root}>
      <CustomHeader title="الشاشة الحرّة" canGoBack />
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : isConnected === false && blocks.length === 0 ? (
        // أوفلاين ومفيش محتوى محفوظ: الحالة المشتركة بدل «لسه مفيش محتوى هنا»
        // اللي كانت بتوهم المستخدم إن الشاشة فاضية فعلًا.
        <NoInternetState onRetry={() => void load()} />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
          showsVerticalScrollIndicator={false}
        >
          {blocks.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="albums-outline" size={22} color={theme.textMuted} />
              <Text style={styles.emptyTitle}>لسه مفيش محتوى هنا</Text>
              <Text style={styles.emptyBody}>
                {failed
                  ? "مقدرناش نقرأ المحتوى دلوقتي. جرّب تاني بعد شوية."
                  : "الأدمن بيضيف اللي بيظهر هنا، فارجع تاني بعد شوية."}
              </Text>
            </View>
          ) : (
            blocks.map((block) => {
              if (block.kind === "image") {
                return (
                  <View key={block.id} style={styles.imageCard}>
                    {!!block.image_url && (
                      <ImageWithFallback
                        uri={block.image_url}
                        style={styles.image}
                        contentFit="cover"
                      />
                    )}
                    {!!block.title && <Text style={styles.imageTitle}>{block.title}</Text>}
                  </View>
                );
              }
              if (block.kind === "badge") {
                return (
                  <View key={block.id} style={styles.badgeRow}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{block.title ?? block.body ?? ""}</Text>
                    </View>
                  </View>
                );
              }
              if (block.kind === "button") {
                return (
                  <TouchableOpacity
                    key={block.id}
                    onPress={() => openLink(block.link_url)}
                    accessibilityRole="button"
                    style={styles.button}
                  >
                    <Text style={styles.buttonText}>{block.title ?? "افتح"}</Text>
                    <Ionicons name="chevron-back" size={14} color={theme.onPrimaryFill} />
                  </TouchableOpacity>
                );
              }
              return (
                <View key={block.id} style={styles.textCard}>
                  {!!block.title && <Text style={styles.textTitle}>{block.title}</Text>}
                  {!!block.body && <Text style={styles.textBody}>{block.body}</Text>}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    centered: { flex: 1, alignItems: "center", justifyContent: "center" },
    content: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, gap: SPACING.sm },
    emptyCard: {
      alignItems: "center",
      gap: 6,
      padding: SPACING.lg,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    emptyTitle: { fontFamily: APP_FONT.semibold, fontSize: TYPE.label, color: theme.textPrimary },
    emptyBody: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 20,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
    },
    imageCard: {
      borderRadius: RADIUS.card,
      overflow: "hidden",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    image: { width: "100%", aspectRatio: 1275 / 718 },
    imageTitle: {
      padding: SPACING.sm,
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    textCard: {
      gap: 4,
      padding: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    textTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    textBody: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 22,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    badgeRow: { flexDirection: "row-reverse" },
    badge: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surfaceElevated,
    },
    badgeText: { fontFamily: APP_FONT.medium, fontSize: TYPE.caption, color: theme.primary },
    button: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    buttonText: { fontFamily: APP_FONT.bold, fontSize: TYPE.label, color: theme.onPrimaryFill },
  });
