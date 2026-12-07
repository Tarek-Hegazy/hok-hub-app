// src/utils/dateUtils.ts

import { formatInTimeZone } from "date-fns-tz";
import { arEG } from "date-fns/locale"; // استيراد اللغة العربية (مصر)

// هذه الدالة ستحول أي تاريخ UTC إلى توقيت مصر وتعرضه بشكل جميل
export const formatDateToLocal = (dateString: string | Date): string => {
  // المنطقة الزمنية لمصر
  const timeZone = "Africa/Cairo";

  return formatInTimeZone(dateString, timeZone, "d MMMM yyyy, hh:mm a", {
    locale: arEG,
  });
};
