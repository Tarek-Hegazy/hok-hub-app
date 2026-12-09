// src/navigation/DrawerNavigator.tsx
import React from "react";
import {
  createDrawerNavigator,
  DrawerContentScrollView,
  DrawerItem,
} from "@react-navigation/drawer";
import { useNavigationState } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View, Text } from "react-native";
import StackNavigator from "./StackNavigator";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../theme/typography";

const Drawer = createDrawerNavigator();

function CustomDrawerContent(props: any) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const navigationState = useNavigationState((state) => state);
  let activeRouteName = "Tabs";
  const mainRoute = navigationState.routes.find(
    (route) => route.name === "MainStack",
  );

  if (mainRoute?.state?.routes && typeof mainRoute.state.index === "number") {
    activeRouteName = mainRoute.state.routes[mainRoute.state.index].name;
  }

  const navigateToScreen = (screenName: string) => {
    props.navigation.navigate("MainStack", { screen: screenName });
  };

  const renderItem = (
    routeName: string,
    labelText: string,
    iconName: string,
  ) => {
    const focused = activeRouteName === routeName;

    return (
      <DrawerItem
        label={() => (
          <View style={[styles.drawerRow, focused && styles.drawerRowFocused]}>
            <Ionicons
              name={iconName as any}
              size={22}
              color={focused ? theme.primary : theme.textSecondary}
            />
            <Text
              style={[styles.drawerLabel, focused && styles.drawerLabelActive]}
            >
              {labelText}
            </Text>
          </View>
        )}
        style={[
          styles.drawerItem,
          focused ? { backgroundColor: theme.background } : null,
        ]}
        onPress={() => navigateToScreen(routeName)}
      />
    );
  };

  return (
    <DrawerContentScrollView
      {...props}
      style={{ backgroundColor: theme.surface }}
      contentContainerStyle={{ paddingVertical: 8 }}
    >
      {renderItem("Tabs", "Tabs", "home-outline")}
      {renderItem("About", "About", "information-circle-outline")}
      {renderItem("Contact", "Contact", "mail-outline")}
      {renderItem("Suggestions", "Suggestions", "bulb-outline")}
    </DrawerContentScrollView>
  );
}

export default function DrawerNavigator() {
  const { theme } = useTheme();

  return (
    <Drawer.Navigator
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerPosition: "right",
        drawerType: "front",
        drawerLabelStyle: { textAlign: "right", flex: 1 },
        drawerItemStyle: { flexDirection: "row" },
        drawerStyle: {
          width: "75%",
          backgroundColor: theme.surface,
          paddingRight: 0,
          marginRight: 0,
          marginLeft: 94,
        },
      }}
    >
      <Drawer.Screen name="MainStack" component={StackNavigator} />
    </Drawer.Navigator>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    drawerItem: {
      width: "100%",
      borderRadius: 8,
      marginVertical: 6,
    },
    drawerRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 10,
      paddingVertical: 10,
      flex: 1,
    },
    drawerRowFocused: {},
    drawerLabel: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPOGRAPHY.body.fontSize,
      textAlign: "right",
      color: theme.textSecondary,
    },
    drawerLabelActive: {
      color: theme.primary,
    },
  });
