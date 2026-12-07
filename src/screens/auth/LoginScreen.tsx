import React from "react";
import { View, Text } from "react-native";
import ScreenContainer from "../../components/shared/ScreenContainer";

export default function LoginScreen() {
  return (
    <ScreenContainer>
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: "white" }}>
          Login Screen (Email/Password) - Coming Soon
        </Text>
      </View>
    </ScreenContainer>
  );
}
