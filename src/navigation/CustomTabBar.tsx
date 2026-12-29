import React, { useEffect, useState } from "react";
import { isAppActive } from "../lib/appLifecycle";
import { View, Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../context/ThemeContext";
import useUiStrings from "../hooks/useUiStrings";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { APP_FONT } from "../theme/typography";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { ThemeColors } from "../theme/theme";
import { SPACING, MIN_TOUCH_TARGET, TAB_BAR_HEIGHT } from "../theme/layout";

import { getSchemeShadows } from "../theme/shadows";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { supabase } from "../lib/supabaseClient";
import { onTeamBadgesChanged } from "../lib/teamBadges";

interface TabBarButtonProps {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  isFocused: boolean;
  onPress: () => void;
  theme: ThemeColors;
  badge?: boolean;
  badgeCount?: number;
}

interface CentralTabButtonProps {
  onPress: () => void;
  theme: ThemeColors;
  mode: "light" | "dark";
  isFocused: boolean;
}

const TabBarButton = ({
  iconName,
  label,
  isFocused,
  onPress,
  theme,
  badge,
  badgeCount,
}: TabBarButtonProps) => {
  let finalIconName: React.ComponentProps<typeof Ionicons>["name"];
  const baseIconName = iconName.replace("-outline", "") as React.ComponentProps<
    typeof Ionicons
  >["name"];

  if (isFocused) {
    finalIconName = baseIconName;
  } else {
    finalIconName = `${baseIconName}-outline` as React.ComponentProps<typeof Ionicons>["name"];
  }

  const tint = isFocused ? theme.barActive : theme.barIdle;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      // TouchableOpacity's default activeOpacity is 0.2; keep the pressed state
      // identical now that the press handling comes from Pressable.
      style={({ pressed }) => [styles.tabButton, pressed && { opacity: 0.2 }]}
      onPress={onPress}
    >
      <View style={styles.iconWrap}>
        <Ionicons name={finalIconName} size={23} color={tint} />
        {badgeCount && badgeCount > 0 ? (
          <View style={[styles.countBadge, { backgroundColor: theme.dangerDeep }]}>
            <Text style={[styles.countBadgeText, { color: theme.onImage }]}>
              {badgeCount > 99 ? "99+" : badgeCount}
            </Text>
          </View>
        ) : badge ? (
          <View style={[styles.dotBadge, { backgroundColor: theme.error }]} />
        ) : null}
      </View>
      <Text style={[styles.tabLabel, { color: tint }]} numberOfLines={1}>
        {label}
      </Text>
      <View
        style={[styles.activeDot, { backgroundColor: isFocused ? theme.barActive : "transparent" }]}
      />
    </Pressable>
  );
};

const CentralTabButton = ({ onPress, theme, mode, isFocused }: CentralTabButtonProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel="الأحداث"
    style={({ pressed }) => [styles.centralButtonContainer, pressed && { opacity: 0.2 }]}
    onPress={onPress}
  >
    {/* الحلقة التانية (centralHalo) اتشالت: طارق شافها بوردر زيادة حوالين
        أيقونة الأحداث. الحلقة الذهبية على القرص + الجلو هما اللي فاضلين. */}
    <View
      style={[
        styles.centralDiscWrap,
        getSchemeShadows(mode).modal,
        { borderColor: isFocused ? `${theme.barActive}FF` : `${theme.barActive}73` },
      ]}
    >
      <LinearGradient
        colors={theme.goldDiscGradient}
        start={{ x: 0.18, y: 0 }}
        end={{ x: 0.82, y: 1 }}
        style={styles.centralDisc}
      >
        <Ionicons name="calendar" size={24} color={theme.discGlyph} />
      </LinearGradient>
    </View>
    <Text style={[styles.centralLabel, { color: theme.barActive }]}>الأحداث</Text>
  </Pressable>
);

const TAB_STRINGS: Record<string, string> = {
  "tab.home": "الرئيسية",
  "tab.events": "الأحداث",
  "tab.teams": "الفرق",
  // التاب بقى «الأدوات» (الشحن نزل لصف في «عرض المزيد»). الاسم هنا افتراضي،
  // واللي في ui_strings بيغلب.
  "tab.tools": "الأدوات",
  "tab.profile": "الحساب",
};

export default function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const { theme, mode } = useTheme();
  // أسماء التابات من ui_strings، والافتراضي هو اللي تحت.
  const tabStrings = useUiStrings(TAB_STRINGS);
  const insets = useSafeAreaInsets();
  const session = useSelector((s: RootState) => s.auth.session);
  const [hasTeamRequests, setHasTeamRequests] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // الشارة بتتحسب بأربع استعلامات صغيرة. التنقل بين التابات كان بيعيدها كل
    // مرة، فبقى فيه حد أدنى ٢٠ ثانية بين الحسابات — والحدث اللحظي
    // (onTeamBadgesChanged) بيتخطى الحد ده عشان العلامة تتشال فورًا.
    let lastCheckAt = 0;
    const check = async (force = false) => {
      if (!force && Date.now() - lastCheckAt < 20000) return;
      lastCheckAt = Date.now();
      if (!session?.user.id) {
        if (!cancelled) setHasTeamRequests(false);
        return;
      }
      const { data: myTeam } = await supabase
        .from("teams")
        .select("id")
        .eq("leader_id", session.user.id)
        .maybeSingle();
      if (!myTeam) {
        if (!cancelled) setHasTeamRequests(false);
      }
      const { data: membership } = await supabase
        .from("team_members")
        .select("team_id")
        .eq("user_id", session.user.id)
        .maybeSingle();
      const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
      if (membership) {
        const lastRead = await AsyncStorage.getItem(`team-last-read-${membership.team_id}`);
        let query = supabase
          .from("team_messages")
          .select("id", { count: "exact", head: true })
          .eq("team_id", membership.team_id)
          .neq("sender_id", session.user.id);
        if (lastRead) query = query.gt("created_at", lastRead);
        const { count: unread } = await query;
        if (!cancelled) setUnreadMessages(unread ?? 0);
      } else if (!cancelled) {
        setUnreadMessages(0);
      }
      // The requests dot marks *new* requests: it clears once the leader opens
      // the requests screen, which stores the newest pending created_at.
      const { data: newestRequest } = await supabase
        .from("team_join_requests")
        .select("created_at")
        .eq("team_id", myTeam?.id ?? "")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1);
      const newestRequestAt = newestRequest?.[0]?.created_at
        ? String(newestRequest[0].created_at)
        : "";
      const requestsSeen = myTeam?.id
        ? await AsyncStorage.getItem(`team-requests-seen-${myTeam.id}`)
        : null;
      if (!cancelled) {
        setHasTeamRequests(!!newestRequestAt && (!requestsSeen || newestRequestAt > requestsSeen));
      }
    };
    void check();
    // شارات الطلبات/الرسائل مش محتاجة دقة ٣٠ ثانية — ١٢٠ ثانية كفاية وبتوفر طلبات.
    const timer = setInterval(() => {
      if (isAppActive()) void check();
    }, 120000);
    // Reading the chat or the requests screen must clear the dot immediately,
    // not on the next 30s tick.
    const unsubscribe = onTeamBadgesChanged(() => void check(true));
    return () => {
      cancelled = true;
      clearInterval(timer);
      unsubscribe();
    };
  }, [session?.user.id, state.index]);
  const barColors: [string, string] = theme.barGradient;

  return (
    <View style={[styles.container, { height: TAB_BAR_HEIGHT + insets.bottom }]}>
      <LinearGradient colors={barColors} style={styles.barFill} />
      <LinearGradient
        colors={[`${theme.barActive}00`, `${theme.barActive}BF`, `${theme.barActive}00`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.topRule}
      />
      <View style={[styles.buttonsContainer, { paddingBottom: insets.bottom }]}>
        <TabBarButton
          label={tabStrings["tab.home"]}
          iconName="home"
          onPress={() => navigation.navigate("الرئيسية")}
          isFocused={state.index === 0}
          theme={theme}
        />
        <TabBarButton
          label={tabStrings["tab.tools"]}
          iconName="construct-outline"
          onPress={() => navigation.navigate("الأدوات")}
          isFocused={state.index === 1}
          theme={theme}
        />
        <CentralTabButton
          onPress={() => navigation.navigate("Community")}
          theme={theme}
          mode={mode}
          isFocused={state.index === 2}
        />
        <TabBarButton
          label={tabStrings["tab.teams"]}
          iconName="people"
          onPress={() => navigation.navigate("الفرق")}
          isFocused={state.index === 3}
          theme={theme}
          badge={hasTeamRequests}
          badgeCount={unreadMessages}
        />
        <TabBarButton
          label={tabStrings["tab.profile"]}
          iconName="person-circle"
          onPress={() => navigation.navigate("الحساب")}
          isFocused={state.index === 4}
          theme={theme}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    overflow: "visible",
  },
  barFill: {
    ...StyleSheet.absoluteFillObject,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  topRule: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  buttonsContainer: {
    ...StyleSheet.absoluteFillObject,
    // Stated, not inherited: native flips `row` under RTL, the web build does
    // not, so الرئيسية sits on the right on both instead of mirroring between them.
    flexDirection: "row-reverse",
    paddingTop: SPACING.xs,
  },
  tabButton: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    alignItems: "center",
  },
  iconWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  tabLabel: {
    fontFamily: APP_FONT.semibold,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
    textAlign: "center",
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 3,
  },
  countBadge: {
    position: "absolute",
    top: -6,
    right: -12,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  countBadgeText: {
    fontSize: 10,
    fontFamily: APP_FONT.bold,
  },
  dotBadge: {
    position: "absolute",
    top: -2,
    right: -6,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  centralButtonContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    // Matches the side labels' baseline (icon 23 + 3 + label 16 inside a 60pt bar),
    // so الأحداث sits on the same line as الرئيسية and the rest.
    paddingBottom: 12,
  },
  centralHalo: {
    position: "absolute",
    bottom: 26,
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 1,
  },
  centralDiscWrap: {
    position: "absolute",
    bottom: 31,
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    padding: 3,
    backgroundColor: "transparent",
  },
  centralDisc: {
    flex: 1,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  centralLabel: {
    fontFamily: APP_FONT.bold,
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
});
