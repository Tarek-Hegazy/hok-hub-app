import AsyncStorage from "@react-native-async-storage/async-storage";

const REDIRECT_KEY = "hokhub:post-auth-redirect";
const REDIRECT_MAX_AGE_MS = 60 * 60 * 1000;

export async function saveHeroesVotingRedirect(): Promise<void> {
  await AsyncStorage.setItem(
    REDIRECT_KEY,
    JSON.stringify({ route: "HeroesList", createdAt: Date.now() }),
  );
}

export async function consumeHeroesVotingRedirect(): Promise<boolean> {
  const saved = await AsyncStorage.getItem(REDIRECT_KEY);
  if (!saved) return false;

  await AsyncStorage.removeItem(REDIRECT_KEY);
  try {
    const value = JSON.parse(saved) as { route?: unknown; createdAt?: unknown };
    return (
      value.route === "HeroesList" &&
      typeof value.createdAt === "number" &&
      Date.now() - value.createdAt <= REDIRECT_MAX_AGE_MS
    );
  } catch {
    return false;
  }
}
