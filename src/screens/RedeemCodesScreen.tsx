import React from "react";
import { ScrollView } from "react-native";
import ScreenContainer from "../components/shared/ScreenContainer";
import RedeemCodesSection from "../components/shared/RedeemCodesSection";

export default function RedeemCodesScreen() {
  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ padding: 15, paddingBottom: 40 }}>
        <RedeemCodesSection />
      </ScrollView>
    </ScreenContainer>
  );
}
