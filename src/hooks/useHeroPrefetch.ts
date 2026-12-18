// src/hooks/useHeroPrefetch.ts
//
// تحميل تفاصيل الأبطال في الخلفية بعد ما القايمة الخفيفة تظهر.
//
// القايمة بقت تجيب أعمدة قليلة (سريعة)، والتفاصيل الكاملة بتتجاب لما البطل
// يتفتح. من غير prefetch، اللي فتح بطلين بس وخرج من غير نت مش هيلاقي غيرهم.
// فبعد ما القايمة توصل، بنجيب التفاصيل على دفعات صغيرة بالترتيب:
// - بتوقف لو النت قطع، وبتكمّل لما يرجع.
// - بتستنى لو فيه تفاصيل بتتحمّل لشاشة مفتوحة (مش بنزاحم المستخدم).
// - مش بتعيد أي بطل تفاصيله متخزنة أصلًا.
// - كل دفعة بتتحفظ في redux-persist، فالتصفح أوفلاين شغال من الفتحة التانية.

import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store/store";
import { prefetchHeroDetails } from "../store/slices/heroesSlice";
import { useNetworkStatus } from "./useNetworkStatus";

/** عدد الأبطال في الدفعة الواحدة. */
const BATCH_SIZE = 10;
/** مهلة بين الدفعات عشان ما نزاحمش أي طلب ظاهر. */
const BATCH_GAP_MS = 250;

export function useHeroPrefetch() {
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const heroes = useSelector((state: RootState) => state.heroes.data);
  const details = useSelector((state: RootState) => state.heroes.details);
  const detailStatus = useSelector((state: RootState) => state.heroes.detailStatus);

  const running = useRef(false);
  const connectedRef = useRef(isConnected);
  connectedRef.current = isConnected;
  // بنقرا آخر تفاصيل من ref مش من الـdeps: لو حطيناها في الـdeps، كل دفعة
  // بتنزّل التفاصيل بتلغي الـeffect اللي شغال (cleanup) فالطابور بيقف في النص.
  const detailsRef = useRef(details);
  detailsRef.current = details;
  // نفس السبب: قايمة الأبطال بيتغيّر مرجعها مع كل دفعة (بنحدّث عنصر فيها).
  const heroesRef = useRef(heroes);
  heroesRef.current = heroes;

  // لو فيه بطل بيتحمّل لشاشة مفتوحة دلوقتي، الـprefetch يستنى دوره.
  const busyWithVisibleScreen = Object.values(detailStatus).some((value) => value === "loading");

  useEffect(() => {
    if (isConnected === false || running.current || busyWithVisibleScreen) return;
    if (heroesRef.current.length === 0) return;

    const pending = heroesRef.current
      .map((hero) => String(hero.id))
      .filter((id) => !detailsRef.current[id]);
    if (pending.length === 0) return;

    let cancelled = false;
    running.current = true;

    (async () => {
      try {
        for (let index = 0; index < pending.length; index += BATCH_SIZE) {
          if (cancelled || connectedRef.current === false) break;
          const batch = pending
            .slice(index, index + BATCH_SIZE)
            .filter((id) => !detailsRef.current[id]);
          await dispatch(prefetchHeroDetails(batch));
          if (index + BATCH_SIZE < pending.length) {
            await new Promise((resolve) => setTimeout(resolve, BATCH_GAP_MS));
          }
        }
      } finally {
        running.current = false;
      }
    })();

    return () => {
      cancelled = true;
      running.current = false;
    };
  }, [dispatch, heroes.length, busyWithVisibleScreen, isConnected]);
}
