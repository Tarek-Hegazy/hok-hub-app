// src/constants/currencies.ts
// Arab currencies + USD used by account offers.
// The DB stores only the 3-letter code; names live here.

export interface CurrencyOption {
  code: string;
  nameAr: string;
  symbol: string;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: "EGP", nameAr: "جنيه مصري", symbol: "ج.م" },
  { code: "SAR", nameAr: "ريال سعودي", symbol: "ر.س" },
  { code: "AED", nameAr: "درهم إماراتي", symbol: "د.إ" },
  { code: "KWD", nameAr: "دينار كويتي", symbol: "د.ك" },
  { code: "QAR", nameAr: "ريال قطري", symbol: "ر.ق" },
  { code: "OMR", nameAr: "ريال عماني", symbol: "ر.ع" },
  { code: "BHD", nameAr: "دينار بحريني", symbol: "د.ب" },
  { code: "JOD", nameAr: "دينار أردني", symbol: "د.أ" },
  { code: "IQD", nameAr: "دينار عراقي", symbol: "د.ع" },
  { code: "LBP", nameAr: "ليرة لبنانية", symbol: "ل.ل" },
  { code: "SYP", nameAr: "ليرة سورية", symbol: "ل.س" },
  { code: "LYD", nameAr: "دينار ليبي", symbol: "د.ل" },
  { code: "MAD", nameAr: "درهم مغربي", symbol: "د.م" },
  { code: "DZD", nameAr: "دينار جزائري", symbol: "د.ج" },
  { code: "TND", nameAr: "دينار تونسي", symbol: "د.ت" },
  { code: "SDG", nameAr: "جنيه سوداني", symbol: "ج.س" },
  { code: "YER", nameAr: "ريال يمني", symbol: "ر.ي" },
  { code: "ILS", nameAr: "شيكل", symbol: "₪" },
  { code: "USD", nameAr: "دولار أمريكي", symbol: "$" },
];

export const currencyByCode = (code: string): CurrencyOption =>
  CURRENCIES.find((c) => c.code === code) ?? {
    code,
    nameAr: code,
    symbol: code,
  };

export const formatPrice = (price: number, currency: string): string => {
  const formatted = Number(price).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currencyByCode(currency).symbol}`;
};
