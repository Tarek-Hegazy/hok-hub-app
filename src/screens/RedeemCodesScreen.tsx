import React, { useEffect } from "react";
import { ScrollView } from "react-native";
import ScreenContainer from "../components/shared/ScreenContainer";
import { SPACING } from "../theme/layout";
import RedeemCodesSection from "../components/shared/RedeemCodesSection";
import { supabase } from "../lib/supabaseClient";

export default function RedeemCodesScreen() {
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
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 15, paddingTop: SPACING.sm, paddingBottom: 40 }}
      >
        <RedeemCodesSection />
      </ScrollView>
    </ScreenContainer>
  );
}
