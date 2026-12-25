import React, { useMemo } from "react";
import { Platform, StatusBar, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OFFLINE_HEADER_INSET_RATIO, isOfflineBarVisible, subscribeOfflineBar } from "../../lib/offlineBarState";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, HEADER, MIN_TOUCH_TARGET, SPACING, headerTopBreathing } from "../../theme/layout";

/** مسافة تحت السطر الفرعي في الهيدر — من توكن الثيم مش رقم عشوائي. */
const SUBTITLE_GAP = SPACING.sm;

interface Props {
  title: string;
  subtitle?: string;
  /** زرار في أول الصف — في RTL بيقع على أقصى اليمين (زرار الرجوع). */
  leading?: React.ReactNode;
  right?: React.ReactNode;
}

/**
 * الهيدر الموحّد للشاشات اللي مش بتستخدم CustomHeader (المتجر، الأحداث،
 * الفرق). نفس مقاسات CustomHeader بالحرف: ٥٢px ارتفاع المحتوى فوق منطقة
 * الأمان، عنوان ٢٠/٢٨ بولد، خط ذهبي رفيع تحت، و١٢px حشو أفقي — فالتبديل بين
 * الشاشات مش بيزحزح العنوان ولا بغيّر لون الشريط.
 */
export default function PageHeader({ title, subtitle, leading, right }: Props) {
  const insets = useSafeAreaInsets();
  // أرضية لارتفاع شريط الحالة: لو الجهاز رجّع inset = ٠ الهيدر بيلزق في
  // علامات الشبكة والواي فاي. الحساب بياخد الأكبر من الـinset وارتفاع الشريط.
  const statusBar = Platform.OS === "android" ? (StatusBar.currentHeight ?? 24) : 0;
  // شريط «لا يوجد اتصال» بياخد مساحة شريط الحالة فوقنا، فلو ظاهر بنحجز ٣٠٪
  // بس بدل ما نحسبها مرتين (وكان بيطلع فراغ كبير فوق الهيدر).
  // لازم تكون reactive: قراءة العلم مرة واحدة عند الرسم مش كفاية، لأن الشريط
  // بيظهر بعد كده والهيدر مابيعيدش الرسم لوحده.
  const [offlineBar, setOfflineBar] = React.useState(isOfflineBarVisible());
  React.useEffect(() => subscribeOfflineBar(setOfflineBar), []);
  const ratio = offlineBar ? OFFLINE_HEADER_INSET_RATIO : 1;
  const topInset = Math.round(Math.max(insets.top, statusBar) * ratio);
  // نفس مساحة التنفس بتاعة CustomHeader بالظبط — من نفس الدالة.
  const { height: windowHeight } = useWindowDimensions();
  const breathing = headerTopBreathing(windowHeight);
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: topInset + breathing,
          // سطر فرعي = ارتفاع زيادة بتوكن الثيم (٨px) عشان الخط الفاصل ينزل
          // والفراغ تحت آخر حبر يبان فعلاً (طلب طارق ٢٣ ديسمبر).
          height: HEADER.height + topInset + breathing + (subtitle ? SUBTITLE_GAP : 0),
        },
      ]}
    >
      <View style={styles.row}>
        {leading ? <View style={styles.leading}>{leading}</View> : null}
        <View style={styles.textBlock}>
          {/* عنوان الصفحة بيلفّ سطرين بدل ما يتقطع (٢٣ ديسمبر). */}
          <Text numberOfLines={2} style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={2} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    bar: {
      backgroundColor: theme.navbar,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.goldHairline,
      justifyContent: "center",
    },
    row: {
      flexDirection: "row-reverse",
      // نفس CustomHeader بالحرف: الصف بيتوسّط رأسيًا جوه ارتفاع الهيدر،
      // فالعنوان بيقعد 12px من فوق (28 سطر جوه 52) زي شاشات الهيدر التاني.
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      // ٨px فوق الصف: بيخلّي العنوان على ٢٤px من أعلى الشاشة بالظبط — نفس
      // رقم CustomHeader المقيس على شاشات المحاكي والكونتر.
      paddingTop: 8,
      height: HEADER.height,
      flex: 1,
    },
    // flex: 1 (مش flexShrink) — الصف space-between: من غير ده، شاشة عندها
    // سهم + عنوان بس (من غير right) كانت بتزق العنوان لآخر الشمال بعيد عن
    // السهم. مع flex: 1 الكتلة بتاخد المساحة والنص (textAlign right) بيلزق
    // جنب السهم، والشاشات اللي عندها right شكلها ما بيتغيّرش.
    // marginRight السالب بيقرّب العنوان من السهم شوية (المسافة دي كانت واسعة
    // في كل الشاشات لأن الأيقونة نفسها ليها حشو جوه بوكسها).
    // العنوان مثبّت من فوق: وجود سطر فرعي أو زرار على اليمين مابيحرّكش مكانه
    // لأعلى ولا لتحت — نفس y في كل شاشة.
    textBlock: { flex: 1, marginRight: -4, justifyContent: "flex-start" },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 20,
      lineHeight: 28,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    subtitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11.5,
      lineHeight: 16,
      color: theme.sectionSubtitle,
      textAlign: "right",
      writingDirection: "rtl",
      // المسافة بتتحسب على ارتفاع الهيدر نفسه (تحت) — padding هنا جوه بار
      // بارتفاع ثابت مش بيزح حاجة، وده اللي خلّى ٢px مش باينة خالص.
      paddingBottom: 0,
    },
    // بوكس السهم بنفس مقاس CustomHeader (28 عرض × 36 لمس) عشان مركز السهم
    // والعنوان يبقوا على نفس الخط في كل الشاشات.
    leading: { width: 28, height: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" },
    right: { flexDirection: "row-reverse", alignItems: "center", gap: 8, alignSelf: "center" },
  });
