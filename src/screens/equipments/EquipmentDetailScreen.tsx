import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { useSelector } from "react-redux";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { Ionicons } from "@expo/vector-icons";
import { RootState } from "../../store/store";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { useMemo } from "react";
import { ThemeColors } from "../../theme/theme";
import { BORDER, RADIUS, SCREEN_TOP_GAP, SPACING, TAB_BAR_HEIGHT } from "../../theme/layout";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";

// استيراد كل المكونات المفصولة
import PageHeader from "../../components/shared/PageHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { decodeUnicodeEscapes } from "../../components/heroes/heroData";
import EquipmentAttributes from "../../components/equipments/EquipmentAttributes";
import EquipmentPassives from "../../components/equipments/EquipmentPassives";
import EquipmentTips from "../../components/equipments/EquipmentTips";
import EquipmentSuitableFor from "../../components/equipments/EquipmentSuitableFor";
import EquipmentGoodAgainst from "../../components/equipments/EquipmentGoodAgainst";
import EquipmentCounteredBy from "../../components/equipments/EquipmentCounteredBy";
import EquipmentActiveSkill from "../../components/equipments/EquipmentActiveSkill";
import EquipmentRecipe from "../../components/equipments/EquipmentRecipe";
import EquipmentTags from "../../components/equipments/EquipmentTags";
import EquipmentDescription from "../../components/equipments/EquipmentDescription";
import SeasonalItemHeader from "../../components/equipments/SeasonalItemHeader";
import SeasonVariantCards from "../../components/equipments/SeasonVariantCards";
import SharePosterModal from "../../share/SharePosterModal";
import { captureView } from "../../share/capture";
import { setShareExpanded, wait } from "../../share/shareMode";
import type { ShareCapture, SharePosterData } from "../../share/types";
import { SHARE_POSTER_ENABLED, showShareComingSoon } from "../../share/shareComingSoon";
import Toast from "react-native-toast-message";
import { isSeasonal, seasonNameAr } from "../../lib/seasonal";

type EquipmentDetailRouteProp = RouteProp<
  { EquipmentDetail: { itemId: string } },
  "EquipmentDetail"
>;

export default function EquipmentDetailScreen() {
  const route = useRoute<EquipmentDetailRouteProp>();
  const { itemId } = route.params;
  const { theme } = useTheme();
  const bottomPadding = useBottomSafeAreaPadding();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const item = useSelector((state: RootState) => state.equipment.data.find((i) => i.id === itemId));
  // المعدة الموسمية صف واحد، والنسخ الستة جواه: بنعرض كارت لكل فئة تحت بعضه.
  const variants = item?.season_variants ?? [];
  // أسماء مكوّنات الوصفة بالعربي: الوصفة متخزنة بالـid، والترجمة في نفس الداتا.
  const allItems = useSelector((state: RootState) => state.equipment.data);
  const componentNames = useMemo(() => {
    const names: Record<string, string> = {};
    for (const row of allItems) {
      const arabic = row.name?.ar;
      if (arabic) names[row.id] = decodeUnicodeEscapes(arabic);
    }
    return names;
  }, [allItems]);
  const seasonal = isSeasonal(item);

  // ==== مشاركة البوستر: نفس نمط شاشة البطل (كابتشر للمحتوى + بوستر) ====
  const windowSize = useWindowDimensions();
  const contentRef = React.useRef<View>(null);
  const contentSizeRef = React.useRef({ width: 0, height: 0 });
  // مجموعات أقسام المعدة: كل مجموعة بتطلع كارت كامل في البوستر، والبوستر
  // بيعرضهم في صف واحد عريض بدل عمود واحد طويل.
  const groupARef = React.useRef<View>(null);
  const groupBRef = React.useRef<View>(null);
  const groupCRef = React.useRef<View>(null);
  const groupDRef = React.useRef<View>(null);
  const groupMetrics = React.useRef<Record<string, { top: number; height: number }>>({});
  const [posterData, setPosterData] = React.useState<SharePosterData | null>(null);
  const [preparingShare, setPreparingShare] = React.useState(false);

  // الارتفاع من onLayout بتاع نفس الـView اللي بيتكابتشر: هو اللي بيعرف
  // آخر المحتوى فين بالظبط. حجم محتوى الـScrollView بيرجّع أكتر من المحتوى
  // الفعلي، فالبوستر كان بيخلص بباند فاضي تحت.
  const handleContentLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    contentSizeRef.current = { width, height };
  };

  const handleSharePress = async () => {
    // الشير متوقف مؤقتًا (طلب طارق ٣١ ديسمبر): توست بدل الكابتشر اللي كان
    // بيسيب الشاشة على أوفرلاي التجهيز وبعدها شاشة فاضية.
    if (!SHARE_POSTER_ENABLED) {
      showShareComingSoon();
      return;
    }
    if (preparingShare || !item) return;
    setPreparingShare(true);
    let shot: ShareCapture | null = null;
    try {
      setShareExpanded(true);
      await wait(450);
      // بنبعت المقاس اللي عندنا ولو صفر: على الويب الـonLayout مش بييجي،
      // والكابتشر بيقيس الـnode بنفسه. من غير ده الزرار كان بيبقى ميت.
      const size = contentSizeRef.current;
      const image = await captureView(contentRef, size.width, size.height, 2);
      const logicalHeight =
        size.height || (image.height * (size.width || windowSize.width)) / (image.width || 1);
      shot = { ...image, label: "المعدة", logicalHeight };
      // قياس المجموعات التلاتة عشان كل واحدة تبقى كارت كامل في البوستر.
      // useRef<View>(null) بيرجّع RefObject<View | null> في أنواع React 19،
      // والدالة أصلاً بتتحقق من ref.current فالنوع لازم يسمح بـnull.
      const measure = (ref: React.RefObject<View | null>, key: string) =>
        new Promise<void>((resolve) => {
          const node = ref.current;
          const root = contentRef.current;
          if (!node || !root) {
            resolve();
            return;
          }
          try {
            node.measureLayout(
              root as never,
              (_x: number, y: number, _w: number, height: number) => {
                groupMetrics.current[key] = { top: Math.round(y), height: Math.round(height) };
                resolve();
              },
              () => resolve(),
            );
          } catch {
            resolve();
          }
        });
      await Promise.all([
        measure(groupARef, "a"),
        measure(groupBRef, "b"),
        measure(groupCRef, "c"),
        measure(groupDRef, "d"),
      ]);
    } catch {
      Toast.show({ type: "error", text1: "تعذر تجهيز البوستر", text2: "جرّب تاني بعد لحظة." });
    } finally {
      setShareExpanded(false);
      setPreparingShare(false);
    }
    if (!shot) return;
    const itemNameAr = decodeUnicodeEscapes(item.name?.ar ?? "معدة");
    setPosterData({
      title: itemNameAr,
      imageUri: item.image_url,
      subtitle: seasonal ? seasonNameAr(item) : decodeUnicodeEscapes(item.name?.en ?? ""),
      tagline: `شوف ${itemNameAr} من تطبيق هوك هاب`,
      captures: [shot],
      // صف واحد من كروت كاملة: كل مجموعة أقسام = كارت.
      layout: "row",
      // ٣ كروت متوازنة: (إحصائيات+وصف+قدرات+وصفة) / (نصائح+مناسبة) / (مواجهات).
      // ٣ كروت بتملا البوستر أكتر من ٤ (الأربعة بتسيب فراغ تحت الكروت القصيرة).
      cards: (() => {
        const metrics = groupMetrics.current;
        const first = metrics.a;
        const second = metrics.b;
        if (!first || !second) return undefined;
        const merged = {
          captureIndex: 0,
          offset: first.top,
          height: second.top + second.height - first.top,
        };
        const rest = (["c", "d"] as const)
          .map((key) => metrics[key])
          .filter((value): value is { top: number; height: number } =>
            Boolean(value && value.height > 80),
          )
          .map((value) => ({ captureIndex: 0, offset: value.top, height: value.height }));
        return [merged, ...rest];
      })(),
      viewportHeight: windowSize.height,
      // عرض الإطار اللي المحتوى اتركب جواه، مش عرض النافذة: على الويب النافذة
      // أوسع من عمود التطبيق، والعرض الغلط بيسحق بانلات البوستر.
      viewportWidth: contentSizeRef.current.width || windowSize.width,
    });
  };

  if (!item) {
    return (
      <ScreenContainer withImage>
        <View style={styles.centered}>
          <Text style={styles.errorText}>لم يتم العثور على المعدة.</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer withImage>
      {/* هيدر الشاشة هو نفس الهيدر الموحّد بتاع باقي التطبيق (PageHeader):
          سهم الرجوع في مكانه، الاسم عربي وتحته الإنجليزي في النص، وصورة
          المعدة على الشمال. الهيدر في مسار الصفحة (مش absolute) فالمحتوى
          بيمشي وراه طبيعي — مفيش بادينج مخمّن ولا ارتفاع محتاج يتقاس. */}
      <PageHeader
        title={decodeUnicodeEscapes(item.name?.ar)}
        subtitle={decodeUnicodeEscapes(item.name?.en)}
        leading={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-forward" size={26} color={theme.primaryFill} />
          </TouchableOpacity>
        }
        right={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => void handleSharePress()}
              accessibilityRole="button"
              accessibilityLabel="مشاركة"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="share-social-outline" size={22} color={theme.primaryFill} />
            </TouchableOpacity>
            <ImageWithFallback
              uri={item.image_url}
              fallbackUris={item.image_url_fallback ? [item.image_url_fallback] : undefined}
              style={styles.headerImage}
            />
          </View>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          // ١٦px زيادة فوق المساحة المعتادة: آخر سطر كان بيتقطع شوية ورا
          // أزرار النظام (طلب طارق ٢٦ ديسمبر).
          { paddingBottom: TAB_BAR_HEIGHT + bottomPadding + SPACING.lg },
        ]}
      >
        <View ref={contentRef} collapsable={false} onLayout={handleContentLayout}>
          <View ref={groupARef} collapsable={false}>
            {seasonal ? <SeasonalItemHeader {...item} /> : null}
            {seasonal ? null : (
              <EquipmentAttributes attributes={item.attributes} cost={item.cost} />
            )}
            <EquipmentTags tags={item.tags} category={item.category} />
            {/* الوصف بعد الإحصائيات والتصنيفات وقبل القدرات — أقرب مكان لطبيعي
              في القراءة، والمكوّن نفسه بيختفي لو مفيش وصف. */}
            <EquipmentDescription
              description={item.short_description}
              attributes={item.attributes}
            />
          </View>
          <View ref={groupBRef} collapsable={false}>
            {seasonal ? null : <EquipmentPassives passives={item.passives} />}
            <EquipmentActiveSkill activeSkill={item.active_skill} />
            {seasonal ? null : <EquipmentRecipe recipe={item.recipe} />}
            {seasonal ? (
              <SeasonVariantCards variants={variants} componentNames={componentNames} />
            ) : null}
          </View>
          <View ref={groupCRef} collapsable={false}>
            <EquipmentTips tips={item.tips} />
            <EquipmentSuitableFor suitableFor={item.suitable_for_heroes} withBox={false} />
          </View>
          <View ref={groupDRef} collapsable={false}>
            {/* --- 2. إضافة المكون الجديد هنا --- */}
            <EquipmentGoodAgainst goodAgainst={item.good_against_heroes} withBox={false} />
            <EquipmentCounteredBy
              counteredBy={item.countered_by}
              counterNotes={item.counter_notes}
            />
          </View>
        </View>
      </ScrollView>

      {preparingShare && (
        <View style={styles.shareOverlay}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={styles.shareOverlayText}>جاري تجهيز البوستر…</Text>
        </View>
      )}

      <SharePosterModal data={posterData} onClose={() => setPosterData(null)} />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    centered: { flex: 1, justifyContent: "center", alignItems: "center" },
    errorText: { ...TYPOGRAPHY.h2, color: theme.textSecondary },
    headerActions: { flexDirection: "row", alignItems: "center", gap: 10 },
    shareOverlay: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: theme.backdrop,
    },
    shareOverlayText: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
    },
    headerImage: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.control,
      borderColor: theme.primary,
      backgroundColor: theme.surface,
    },
    scrollContent: {
      // نفس المسافة الموحّدة تحت الهيدر في كل الشاشات — صف البدجات مكانش
      // ملزوق في الخط الذهبي (طلب طارق ٢٦ ديسمبر).
      paddingTop: SCREEN_TOP_GAP,
      // --- 👇 التعديل هنا 👇 ---
      // تم زيادة القيمة لتكون أكبر من ارتفاع الـ Tab Bar
      paddingBottom: 0,
    },
  });
