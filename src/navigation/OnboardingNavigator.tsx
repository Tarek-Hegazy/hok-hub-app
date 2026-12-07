import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useTheme } from "../context/ThemeContext";

// استيراد الشاشات
import UsernameScreen from "../screens/auth/UsernameScreen";
import GameplayQuestionsScreen from "../screens/auth/GameplayQuestionsScreen";
import PersonalQuestionsScreen from "../screens/auth/PersonalQuestionsScreen";

export type OnboardingStackParamList = {
  Username: undefined;
  PersonalQuestions: undefined;
  GameplayQuestions: undefined;
};

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

export default function OnboardingNavigator() {
  const { theme } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen
        name="Username"
        component={UsernameScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name="PersonalQuestions"
        component={PersonalQuestionsScreen}
      />
      <Stack.Screen
        name="GameplayQuestions"
        component={GameplayQuestionsScreen}
      />
    </Stack.Navigator>
  );
}
