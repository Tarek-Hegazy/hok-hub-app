import { Hero } from "../../store/slices/heroesSlice";
import { localizedText } from "../heroes/heroData";

function normalizeReference(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value)
    .trim()
    .toLocaleLowerCase()
    .normalize("NFKC")
    .replace(/[\s_-]+/g, "");
}

export function resolveEquipmentHero(reference: unknown, heroes: Hero[]): Hero | null {
  const key = normalizeReference(reference);
  if (!key) return null;

  const byId = heroes.find((hero) => normalizeReference(hero.id) === key);
  if (byId) return byId;

  return (
    heroes.find((hero) => {
      const arabicName = normalizeReference(localizedText(hero.name?.ar));
      const englishName = normalizeReference(localizedText(hero.name?.en));
      return arabicName === key || englishName === key;
    }) ?? null
  );
}

export function resolveEquipmentHeroIds(references: unknown, heroes: Hero[]): string[] {
  if (!Array.isArray(references)) return [];
  const uniqueReferences = [...new Set(references.map(normalizeReference).filter(Boolean))];
  const resolved = uniqueReferences.flatMap((reference) => {
    const match = resolveEquipmentHero(reference, heroes);
    return match ? [String(match.id)] : [];
  });
  return [...new Set(resolved)];
}
