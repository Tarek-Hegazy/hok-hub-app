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
      <ScrollView contentContainerStyle={{ padding: 15, paddingBottom: 40 }}>
        <RedeemCodesSection />
      </ScrollView>
    </ScreenContainer>
  );
}
