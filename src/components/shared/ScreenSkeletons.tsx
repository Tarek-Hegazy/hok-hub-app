import React from "react";
import { View, StyleSheet, Text, useWindowDimensions } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT } from "../../theme/typography";
import { RADIUS } from "../../theme/layout";

function B({ style }: { style: object }) {
  const { theme } = useTheme();
  return <View style={[{ backgroundColor: theme.skeletonHighlight, borderRadius: 8 }, style]} />;
}

/**
 * بدج التحميل العايم. position: absolute فوق المحتوى فمش واخد مساحة في الـlayout
 * خالص — يعني السكلتون بيقعد في نفس مكان الكروت الحقيقية، والبدج بيمرق فوقهم من
 * غير ما يزحزح حاجة. pointerEvents: none عشان ما يمنعش لمس أي حاجة تحته.
 *
 * التباين مقيس على theme.card: النص theme.textSecondary.
 */
export function LoadingBadge({ label, topOffset = 10 }: { label: string; topOffset?: number }) {
  const { theme } = useTheme();
  return (
    <View pointerEvents="none" style={[styles.badgeLayer, { paddingTop: topOffset }]}>
      <View
        style={[
          styles.badge,
          {
            backgroundColor: theme.card,
            borderColor: theme.goldHairline,
            shadowColor: theme.textPrimary,
          },
        ]}
      >
        <Text style={[styles.badgeText, { color: theme.textSecondary }]}>{label}</Text>
      </View>
    </View>
  );
}

/**
 * السكلتون + بدج التحميل العايم. الأطفال بياخدوا نفس مساحة المحتوى النهائي،
 * والبدج بيتحط فوقهم absolute فما بيدفعش حاجة لتحت.
 */
export function LoadingSkeleton({
  label,
  children,
  badgeTopOffset,
}: {
  label: string;
  children: React.ReactNode;
  /** مسافة البادج من فوق — بتتظبط لما الشاشة مش بتحسب منطقة الأمان. */
  badgeTopOffset?: number;
}) {
  return (
    <View style={{ flex: 1 }}>
      {children}
      <LoadingBadge label={label} topOffset={badgeTopOffset} />
    </View>
  );
}

/**
 * سكلتون الفرق. البلوكات اللي فوق مش زينة: كل واحد بيرسم نفس ارتفاع عنصر حقيقي
 * (هيدر ١٦+٣٤، بحث ١١+٤٠، تابات ١٠+٣٢، فلاتر ٨+٢٩) عشان أول كارت فريق يطلع في
 * نفس مكانه بالظبط لما البيانات توصل.
 */
export function TeamsSkeleton({ count = 3 }: { count?: number }) {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      {/* العنوان الحقيقي (PageHeader) بقى بيتـرسم من الشاشة نفسها جوه السكلتون،
          فمفيش بلوك عنوان مزيّف هنا — كده السكلتون والمحتوى على نفس الهندسة
          بالظبط من أول بكسل. */}
      <View style={{ paddingHorizontal: 15, paddingTop: 11 }}>
        <B style={{ height: 40, borderRadius: 12 }} />
      </View>
      <View style={{ flexDirection: "row-reverse", gap: 8, paddingHorizontal: 15, paddingTop: 10 }}>
        <B style={{ flex: 1, height: 32, borderRadius: RADIUS.pill }} />
        <B style={{ flex: 1, height: 32, borderRadius: RADIUS.pill }} />
      </View>
      <View style={{ flexDirection: "row-reverse", gap: 7, paddingHorizontal: 15, paddingTop: 8 }}>
        <B style={{ width: 84, height: 29, borderRadius: RADIUS.pill }} />
        <B style={{ width: 96, height: 29, borderRadius: RADIUS.pill }} />
        <B style={{ width: 76, height: 29, borderRadius: RADIUS.pill }} />
      </View>
      <View style={{ paddingHorizontal: 15, paddingTop: 4, gap: 10 }}>
        {Array.from({ length: Math.max(1, count) }).map((_, i) => (
          // الارتفاع ١٤٤ = ارتفاع كارت الفريق الحقيقي بالظبط (٥٢ + ٨ + ٢٤ + ٨ + ٣٢ + ٢٠ بودنج).
          <View
            key={i}
            style={[
              styles.teamCard,
              { backgroundColor: theme.skeleton, borderColor: theme.border },
            ]}
          >
            <View style={styles.row}>
              <B style={{ width: 52, height: 52, borderRadius: 14 }} />
              <View style={{ flex: 1, gap: 8 }}>
                <B style={{ width: "55%", height: 15 }} />
                <B style={{ width: "35%", height: 12 }} />
              </View>
              <B style={{ width: 44, height: 22, borderRadius: 11 }} />
            </View>
            <View style={styles.row}>
              <B style={{ width: 56, height: 24, borderRadius: 12 }} />
              <B style={{ width: 56, height: 24, borderRadius: 12 }} />
              <B style={{ width: 56, height: 24, borderRadius: 12 }} />
            </View>
            <B style={{ height: 32, borderRadius: 12 }} />
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * سكلتون الأحداث: أول كارت بنفس مقاس الحدث المميّز الحقيقي (غلاف ١٥٠ + بودي)،
 * والباقي بنفس مقاس كروت القايمة (صورة صغيرة + سطور).
 */
export function EventsSkeleton({ count = 3 }: { count?: number }) {
  const { theme } = useTheme();
  const rest = Math.max(0, Math.max(1, count) - 1);
  return (
    // نفس هوامش القايمة الحقيقية بالظبط: paddingHorizontal 15 + paddingTop 12،
    // عشان مفيش أي قفزة لما المحتوى يوصل.
    <View style={{ paddingHorizontal: 15, paddingTop: 12 }}>
      {/* الكارت المميّز الحقيقي ٣٢١ = غلاف ١٥٠ + بودي ١٦٩. البودي مبني بنفس
          صفوفه: وصف سطرين (٣٦) + صف الهوية (٩+٣٠) + صف تحت (٦+١٨) + الأزرار (٩+٤٠) + بودنج ٢١. */}
      <View
        style={[styles.featured, { backgroundColor: theme.skeleton, borderColor: theme.border }]}
      >
        <B style={{ height: 150, borderRadius: 0 }} />
        <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 11 }}>
          <B style={{ width: "96%", height: 18 }} />
          <B style={{ width: "74%", height: 18 }} />
          <View
            style={[
              styles.row,
              {
                marginTop: 9,
                height: 30,
                borderTopWidth: 1,
                borderTopColor: theme.border,
                paddingTop: 9,
              },
            ]}
          >
            <B style={{ width: 20, height: 20, borderRadius: 10 }} />
            <B style={{ width: 96, height: 12 }} />
          </View>
          <View style={[styles.row, { marginTop: 6, height: 18 }]}>
            <B style={{ width: 84, height: 12 }} />
            <B style={{ width: 56, height: 12 }} />
          </View>
          <View style={[styles.row, { marginTop: 9, height: 40 }]}>
            <B style={{ flex: 1, height: 30, borderRadius: 10 }} />
            <B style={{ flex: 1, height: 30, borderRadius: 10 }} />
            <B style={{ flex: 1, height: 30, borderRadius: 10 }} />
          </View>
        </View>
      </View>
      {/* رأس «أحداث أخرى»: ١٠٢px بالظبط زي الحقيقي (١٤ فوقه + ٨٠ + ٨ تحته)،
          عشان الكارت اللي بعده يقعد في نفس مكانه. */}
      {rest > 0 ? (
        <View
          style={{
            flexDirection: "row-reverse",
            alignItems: "center",
            gap: 8,
            marginTop: 14,
            marginBottom: 8,
            height: 80,
          }}
        >
          <B style={{ width: 3, height: 34, borderRadius: 2 }} />
          <View style={{ gap: 6 }}>
            <B style={{ width: 132, height: 22 }} />
            <B style={{ width: 190, height: 14 }} />
          </View>
        </View>
      ) : null}
      {Array.from({ length: rest }).map((_, i) => (
        <View
          key={i}
          style={[styles.evRow, { backgroundColor: theme.skeleton, borderColor: theme.border }]}
        >
          <B style={{ width: 62, height: 62, borderRadius: 12 }} />
          <View style={{ flex: 1, gap: 7 }}>
            <B style={{ width: "40%", height: 11 }} />
            <B style={{ width: "80%", height: 14 }} />
            <B style={{ width: "60%", height: 12 }} />
            <B style={{ width: "45%", height: 11 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** سكلتون سوق الحسابات: شبكة عمودين بنفس مقاسات كارت العرض الحقيقي. */
export function AccountsSkeleton() {
  const { theme } = useTheme();
  return (
    <View style={styles.grid}>
      {Array.from({ length: 2 }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.accountCard,
            { backgroundColor: theme.skeleton, borderColor: theme.goldHairline },
          ]}
        >
          <B style={{ height: 104, borderRadius: 0 }} />
          <View style={{ padding: 10, gap: 10 }}>
            <B style={{ width: "80%", height: 14 }} />
            <View style={styles.row}>
              <B style={{ width: 52, height: 20, borderRadius: 10 }} />
              <B style={{ width: 44, height: 20, borderRadius: 10 }} />
            </View>
            <B style={{ width: "50%", height: 16 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** سكلتون عروض الشركاء: نفس هوامش الكارت الحقيقي (١٢ حولين الكارت جوه بودنج ١٦). */
export function OffersSkeleton() {
  const { theme } = useTheme();
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
      {Array.from({ length: 2 }).map((_, i) => (
        <View
          key={i}
          style={{
            marginHorizontal: 12,
            marginBottom: 11,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: theme.primary + "33",
            backgroundColor: theme.card,
            overflow: "hidden",
          }}
        >
          <B style={{ aspectRatio: 16 / 9, borderRadius: 0 }} />
          <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 7 }}>
            <B style={{ width: "76%", height: 15 }} />
            <B style={{ width: "48%", height: 13 }} />
            <B style={{ height: 31, borderRadius: 9, marginTop: 2 }} />
            <B style={{ height: 31, borderRadius: 9 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  card: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 12 },
  teamCard: {
    height: 144,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  featured: { borderWidth: 1, borderRadius: 18, overflow: "hidden" },
  evRow: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1,
    borderRadius: 15,
    padding: 10,
    marginBottom: 10,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  // ٢٠٧ = ارتفاع كارت العرض الحقيقي في سوق الحسابات.
  accountCard: {
    width: "48.5%",
    height: 207,
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 10,
  },
  badgeLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    paddingTop: 10,
    zIndex: 5,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    minHeight: 30,
    justifyContent: "center",
    // ظل خفيف عشان يبان عايم فوق الكروت مش جزء منها.
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  badgeText: {
    fontFamily: APP_FONT.medium,
    fontSize: 13,
    writingDirection: "rtl",
  },
});

/**
 * سكلتون تير ليست. كل بلوك بيرسم نفس مقاسات الصف الحقيقي بالظبط
 * (كارت surface + بوردر + padding ١٠، بادج ٤٠، صورة ٥٢×٥٢ وسطر اسم ١٠px)
 * فالصفوف ما بتتحركش لما الأبطال توصل — بيحلّ محلّها نفس الشكل.
 */
export function TierListSkeleton({ rows = 4, perRow }: { rows?: number; perRow?: number }) {
  const { theme } = useTheme();
  // عدد المربعات في الصف محسوب من عرض الشاشة بنفس معادلة الصف الحقيقي:
  // (عرض الشاشة − ٣٠ هامش الشاشة − ٢٢ بوردر+بادنج الكارت − ٤٠ بادج − ١٠ مسافة)
  // مقسوم على (٥٦ مربع + ٨ مسافة). رقم ثابت كان بيطلع ٥ على شاشة بتاخد ٤.
  const { width } = useWindowDimensions();
  const perRowCount = perRow ?? Math.max(2, Math.floor((width - 94) / 64));
  const rowsArray = Array.from({ length: rows });
  const heroesArray = Array.from({ length: perRowCount });
  return (
    <View>
      {rowsArray.map((_, r) => (
        <View
          key={r}
          style={[
            tierStyles.row,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <B style={{ width: 40, alignSelf: "stretch", borderRadius: RADIUS.chip }} />
          <View style={tierStyles.grid}>
            {heroesArray.map((__, h) => (
              <View key={h} style={tierStyles.hero}>
                <B style={{ width: 52, height: 52, borderRadius: RADIUS.md }} />
                <B style={{ width: 36, height: 12, marginTop: 3, borderRadius: 4 }} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const tierStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 10,
  },
  grid: { flex: 1, flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  hero: { width: 56, alignItems: "center" },
});
