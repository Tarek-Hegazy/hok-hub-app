import React, { useMemo } from "react";
import FilterChipBar from "../shared/FilterChipBar";
import { decodeUnicodeEscapes } from "./heroData";

interface Props {
  tiers: string[];
  selectedTier: string | null;
  onSelect: (tier: string | null) => void;
}

export default function TierFilter({ tiers, selectedTier, onSelect }: Props) {
  // نفس الشكل المشترك: صف واحد مقفول بدل شرايط منفصلة (طلب طارق 18 ديسمبر).
  const options = useMemo(
    () => ["الكل", ...tiers.map((tier) => decodeUnicodeEscapes(tier))],
    [tiers],
  );
  const value = selectedTier === null ? "الكل" : decodeUnicodeEscapes(selectedTier);
  return (
    <FilterChipBar
      options={options}
      value={value}
      onChange={(next) =>
        onSelect(next === "الكل" ? null : (tiers[options.indexOf(next) - 1] ?? null))
      }
      accessibilityLabel="فلترة حسب التيير"
    />
  );
}
