import React, { useEffect } from "react";
import { ScrollView } from "react-native";
import ScreenContainer from "../components/shared/ScreenContainer";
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
    <ScreenContainer>
      {/* paddingTop ٦ بدل ١٥: الفراغ بين الهيدر وأول كارت كان كبير. المسافة دي
          خاصة بالشاشة دي (مش من ThemedScreenLayout المشترك). */}
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 15, paddingTop: 6, paddingBottom: 40 }}
      >
        <RedeemCodesSection />
      </ScrollView>
    </ScreenContainer>
  );
}
