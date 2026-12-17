// src/hooks/useAccountTypeStyles.ts
//
// ألوان أنواع الحسابات بتوصل من الكاش/السيرفر بعد أول رسم، فالشاشة اللي
// بتعرض اسم أو بادج لازم ترسم تاني لما توصل. الهوك ده بيعمل الاشتراك ده.

import { useEffect, useState } from "react";
import { subscribeAccountTypeStyles } from "../services/accountTypeStyles";

export default function useAccountTypeStyles(): void {
  const [, setVersion] = useState(0);
  useEffect(() => subscribeAccountTypeStyles(() => setVersion((version) => version + 1)), []);
}
