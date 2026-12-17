// الدول العربية المتاحة لاختيار الدولة في الملف الشخصي والفرق.
export interface ArabCountry {
  code: string;
  name: string;
  flag: string;
}

export const ARAB_COUNTRIES: ArabCountry[] = [
  { code: "EG", name: "مصر", flag: "🇪🇬" },
  { code: "SA", name: "السعودية", flag: "🇸🇦" },
  { code: "AE", name: "الإمارات", flag: "🇦🇪" },
  { code: "KW", name: "الكويت", flag: "🇰🇼" },
  { code: "QA", name: "قطر", flag: "🇶🇦" },
  { code: "BH", name: "البحرين", flag: "🇧🇭" },
  { code: "OM", name: "عُمان", flag: "🇴🇲" },
  { code: "YE", name: "اليمن", flag: "🇾🇪" },
  { code: "JO", name: "الأردن", flag: "🇯🇴" },
  { code: "LB", name: "لبنان", flag: "🇱🇧" },
  { code: "SY", name: "سوريا", flag: "🇸🇾" },
  { code: "IQ", name: "العراق", flag: "🇮🇶" },
  { code: "PS", name: "فلسطين", flag: "🇵🇸" },
  { code: "SD", name: "السودان", flag: "🇸🇩" },
  { code: "LY", name: "ليبيا", flag: "🇱🇾" },
  { code: "TN", name: "تونس", flag: "🇹🇳" },
  { code: "DZ", name: "الجزائر", flag: "🇩🇿" },
  { code: "MA", name: "المغرب", flag: "🇲🇦" },
  { code: "MR", name: "موريتانيا", flag: "🇲🇷" },
  { code: "SO", name: "الصومال", flag: "🇸🇴" },
  { code: "DJ", name: "جيبوتي", flag: "🇩🇯" },
  { code: "KM", name: "جزر القمر", flag: "🇰🇲" },
];

export const findCountry = (code?: string | null): ArabCountry | null => {
  if (!code) return null;
  const wanted = String(code).trim().toUpperCase();
  return ARAB_COUNTRIES.find((country) => country.code === wanted) ?? null;
};

export const countryName = (code?: string | null): string => findCountry(code)?.name ?? "";

export const countryLabel = (code?: string | null): string => {
  const country = findCountry(code);
  return country ? `${country.flag} ${country.name}` : "";
};
