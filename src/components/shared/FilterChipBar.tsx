// src/components/shared/FilterChipBar.tsx
//
// شريط فلاتر واحد مقفول: كل الشرايط في مستطيل واحد بحد ذهبي رفيع، خلفياتهم
// شفافة، بينهم فواصل رفيعة، والنشط بس اللي خلفيته ملوّنة. الهدف إنه ياخد صف
// واحد بدل صفّين ويوفّر مساحة أول كل شاشة.
//
// المقاسات كلها نسبة من عرض الشاشة (مش px ثابتة)، وفيه slot جنبه على الشمال
// لزرار طريقة العرض عشان الشريط مايزقوش برّه الشاشة.

import React, { useMemo } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  I18nManager,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import FitText from "./FitText";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

interface Props {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  /** عنصر جنب الشريط (زرار طريقة العرض مثلًا) — بياخد مساحته الثابتة. */
  trailing?: React.ReactNode;
  accessibilityLabel?: string;
  /** لما الفلاتر أكتر من اللي ياخده صف واحد: الشريط بيسحب أفقيًا بنفس الشكل. */
  scrollable?: boolean;
}

export default function FilterChipBar({
  options,
  value,
  onChange,
  trailing,
  accessibilityLabel,
  scrollable,
}: Props) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  // كل المقاسات نسبة من عرض الشاشة: على شاشة كبيرة بيكبر، وعلى ٣٦٠px يصغر
  // من غير ما النص يبقى مضغوط لدرجة مش مقروءة.
  const styles = useMemo(() => createStyles(theme, width, scrollable), [theme, width, scrollable]);
  const scrollRef = React.useRef<ScrollView | null>(null);

  // الويب بيرصّ المحتوى من الشمال مهما كان RTL، فبنوقف الشريط على آخره عشان
  // أول فلتر (الكل/أول فئة) يبقى على اليمين زي التصميم. بنعيد المحاولة بعد
  // الرسم كمان لأن عرض المحتوى مش بيكون جاهز أول لحظة.
  const parkAtEnd = React.useCallback(() => {
    if (I18nManager.isRTL) return;
    scrollRef.current?.scrollToEnd({ animated: false });
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: false }));
  }, []);

  const renderChips = () =>
    options.map((option, index) => {
      const active = option === value;
      return (
        <Pressable
          key={option}
          onPress={() => onChange(option)}
          accessibilityRole="tab"
          accessibilityState={{ selected: active }}
          style={[styles.chip, index > 0 && styles.chipDivider, active && styles.chipActive]}
        >
          <FitText
            label={option}
            style={[styles.chipText, active && styles.chipTextActive]}
            minScale={0.6}
          />
        </Pressable>
      );
    });

  return (
    <View style={styles.row}>
      <View style={styles.bar} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
        {scrollable ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.scrollRow}
              style={styles.scrollFill}
              ref={scrollRef}
              // الويب بيرصّ المحتوى من الشمال مهما كان RTL، فبنوقف الشريط على
              // آخره عشان أول فلتر (الكل/أول فئة) يبقى على اليمين زي التصميم.
              onContentSizeChange={() => parkAtEnd()}
              onLayout={() => parkAtEnd()}
            >
              {renderChips()}
            </ScrollView>
            {/* fade خفيف على الطرف اللي فيه محتوى مخفي، عشان يبان إنه بيسحب. */}
            <LinearGradient
              pointerEvents="none"
              colors={[theme.card, "transparent"]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.edgeFade}
            />
          </>
        ) : (
          renderChips()
        )}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

const createStyles = (theme: ThemeColors, width: number, scrollable?: boolean) => {
  // ٣٦٠px → ١١.٥ · ٤٣٠px → ١٣.٧ · ٧٦٨px (تابلت) → ١٤ (بحد أقصى)
  // في وضع السكرول الخط أصغر شوية عشان يبان أكبر عدد من الفلاتر قبل السحب.
  const baseFont = Math.min(14, Math.max(11, (width / 430) * 13.5));
  const fontSize = scrollable ? Math.max(10, Math.min(11, baseFont - 1.5)) : baseFont;
  const padV = Math.min(9, Math.max(6, (width / 430) * 8));
  return StyleSheet.create({
    // البادينج من تحت بس (٢–٣px) عشان الشريط مايلزقش في الكارت اللي تحته.
    row: { flexDirection: "row-reverse", alignItems: "center", gap: 8, paddingBottom: 3 },
    bar: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row-reverse",
      alignItems: "stretch",
      borderWidth: 1,
      borderColor: theme.goldHairline,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: theme.card,
    },
    chip: {
      // في الوضع العادي كل شريط بياخد نصيبه بالتساوي؛ في وضع السكرول بياخد
      // عرض نصه بس (الأسماء كاملة، مفيش اختصار) — من غير flexBasis صفري
      // عشان مايتحولش لعرض صفر.
      ...(scrollable
        ? { flexGrow: 0, flexShrink: 0, flexBasis: "auto" as const }
        : { flex: 1, flexShrink: 1 }),
      minWidth: 0,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: padV,
      // في وضع السكرول الفلاتر بتاخد حشو أصغر عشان تبان كلها من غير ما
      // آخر شريط يتقص على حرف الإطار.
      paddingHorizontal: scrollable ? 4 : 2,
    },
    // حشو صغير على طرفي المحتوى جوه السكرول، عشان أول وآخر شريط يبقوا
    // كاملين مش مقصوصين على حرف الإطار.
    scrollRow: {
      // flexGrow: 1 ضروري: من غيره الحاوية بتاخد عرض المحتوى بس وبتتقفل على
      // الشمال، فالشيبس بتتجمّع على الشمال ويفضل فراغ ميت على اليمين.
      // بالـflexGrow الحاوية بتاخد عرض الشريط كله، وrow-reverse بيرصّ من اليمين.
      flexGrow: 1,
      flexDirection: "row-reverse",
      alignItems: "stretch",
      paddingHorizontal: scrollable ? 4 : 0,
    },
    scrollFill: { flex: 1, minWidth: 0 },
    edgeFade: { position: "absolute", left: 0, top: 0, bottom: 0, width: Math.max(18, width / 24) },
    chipDivider: {
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: theme.goldHairline,
    },
    chipActive: { backgroundColor: theme.selectedFill },
    chipText: {
      fontFamily: APP_FONT.semibold,
      fontSize,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    chipTextActive: { fontFamily: APP_FONT.bold, color: theme.onSelectedFill },
    trailing: { flexShrink: 0 },
  });
};
