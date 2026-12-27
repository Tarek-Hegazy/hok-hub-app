import React, { useEffect } from "react";
import { ScrollView, View } from "react-native";
import ScreenContainer from "../components/shared/ScreenContainer";
import ShareFloatingButton from "../components/share/ShareFloatingButton";
import SharePosterModal from "../share/SharePosterModal";
import { useSharePoster } from "../share/useSharePoster";
import { SPACING } from "../theme/layout";
import RedeemCodesSection from "../components/shared/RedeemCodesSection";
import { supabase } from "../lib/supabaseClient";

export default function RedeemCodesScreen() {
  // مشاركة أكواد الاسترداد كبوستر (الزرار مخفي ورا فلاج المشاركة).
  const share = useSharePoster({
    title: "أكواد الاسترداد",
    subtitle: "أكواد هوك هاب",
    tagline: "جرّب أكواد الاسترداد من تطبيق هوك هاب",
  });
  useEffect(() => {
    void supabase.rpc("increment_section_view", { p_section_key: "redeem_codes" }).then(
      () => undefined,
      () => undefined,
    );
  }, []);

  return (
    // من غير "top": الهيدر الأصلي حجز مساحة شريط الحالة، فكانت بتتحجز تاني.
    <ScreenContainer edges={["left", "right", "bottom"]}>
      {/* نفس فراغ «عن التطبيق» تحت الهيدر: ٨. */}
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 15,
            paddingTop: SPACING.sm,
            paddingBottom: 40,
          }}
        >
          <RedeemCodesSection />
        </ScrollView>
      </View>
      <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
      <SharePosterModal data={share.posterData} onClose={share.closePoster} />
    </ScreenContainer>
  );
}
