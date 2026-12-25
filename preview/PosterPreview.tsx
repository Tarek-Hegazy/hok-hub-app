import React, { useEffect, useMemo } from "react";
import { ScrollView, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useTheme } from "../src/context/ThemeContext";
import SharePoster from "../src/components/share/SharePoster";
import { AppDispatch, RootState } from "../src/store/store";
import { fetchHeroes } from "../src/store/slices/heroesSlice";
import { heroLane, heroName, heroRole, scoreHeroes } from "../src/lib/heroMatchups";
import HeroName from "../src/components/heroes/HeroName";

export default function PosterPreview() {
  const dispatch = useDispatch<AppDispatch>();
  const { theme } = useTheme();
  const heroes = useSelector((state: RootState) => state.heroes.data);
  const status = useSelector((state: RootState) => state.heroes.status);

  useEffect(() => {
    if (heroes.length === 0 && status === "idle") void dispatch(fetchHeroes(null));
  }, [dispatch, heroes.length, status]);

  const target = useMemo(
    () => heroes.find((hero) => String(hero.id) === "132") ?? heroes[0] ?? null,
    [heroes],
  );

  const counters = useMemo(() => {
    if (!target || heroes.length === 0) return [];
    return scoreHeroes(heroes, [target])
      .filter((row) => row.score > 0)
      .slice(0, 3);
  }, [target, heroes]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={{ padding: 12, alignItems: "center" }}>
        <SharePoster title="كونتر التيم" tagline="جرّب أداة كونتر التيم من تطبيق هوك هاب">
          <Text
            style={{
              color: theme.textMuted,
              textAlign: "right",
              writingDirection: "rtl",
              fontSize: 11,
            }}
          >
            {`تيم الخصم: ${heroName(target)}`}
          </Text>
          {counters.map((row) => (
            <View
              key={row.hero.id}
              style={{
                flexDirection: "row-reverse",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 6,
                borderBottomWidth: 1,
                borderBottomColor: theme.goldHairline,
              }}
            >
              <HeroName
                hero={row.hero}
                style={{ color: theme.textPrimary, fontSize: 13 }}
                enStyle={{ color: theme.textMuted, fontSize: 10 }}
                stacked
              />
              <Text style={{ color: theme.primary, fontSize: 12 }}>
                {[heroLane(row.hero), heroRole(row.hero)].filter(Boolean).join(" · ")}
              </Text>
            </View>
          ))}
        </SharePoster>
      </View>
    </ScrollView>
  );
}
