// src/hooks/useContentRealtime.ts
//
// قناة realtime واحدة لتحديثات المحتوى: أبطال، أقسام الرئيسية، نصوص الواجهة،
// كاروسيل. الأدمن بيعدّل من اللوحة والتغيير لازم يسمع عند كل المستخدمين فورًا.
//
// قبل كده كان فيه بث لقناتين (شات الفريق + عروض الشركاء) وبس، والمحتوى كان
// بيوصل لما المستخدم يخرج ويرجع للشاشة. القناة دي بتضيف اشتراك واحد بأربع
// مراقبات بدل ما كل شاشة تعمل قناتها.

import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../store/store";
import { supabase } from "../lib/supabaseClient";
import { fetchHeroes } from "../store/slices/heroesSlice";
import { notifyContentChanged } from "../lib/contentRefresh";

/** تجميع الضربات: الأدمن بيعمل كذا حفظ ورا بعض، مش عايزين طلب لكل واحد. */
const DEBOUNCE_MS = 1500;

export function useContentRealtime() {
  const dispatch = useDispatch<AppDispatch>();
  const timers = useRef<Record<string, ReturnType<typeof setTimeout> | null>>({});

  useEffect(() => {
    const later = (key: string, run: () => void) => {
      const existing = timers.current[key];
      if (existing) clearTimeout(existing);
      timers.current[key] = setTimeout(() => {
        timers.current[key] = null;
        run();
      }, DEBOUNCE_MS);
    };

    const channel = supabase
      .channel("content-updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "heroes" }, () => {
        later("heroes", () => {
          void dispatch(fetchHeroes(null));
          notifyContentChanged("heroes");
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "home_sections" }, () => {
        later("sections", () => notifyContentChanged("sections"));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ui_strings" }, () => {
        later("strings", () => notifyContentChanged("strings"));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "carousel_items" }, () => {
        later("carousel", () => notifyContentChanged("carousel"));
      })
      .subscribe();

    return () => {
      Object.values(timers.current).forEach((timer) => timer && clearTimeout(timer));
      timers.current = {};
      void supabase.removeChannel(channel);
    };
  }, [dispatch]);
}
