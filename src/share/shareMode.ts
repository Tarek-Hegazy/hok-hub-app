// src/share/shareMode.ts
//
// وضع المشاركة: لما بنجهّز البوستر، كل الأكورديونات لازم تكون مفتوحة عشان
// السكرين شوت تاخد المحتوى كله. الشاشة بتفتح الوضع ده، CollapsibleSection
// بيقراه، وبعد الكابتشر بنقفله.

import { useSyncExternalStore } from "react";

let expanded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function setShareExpanded(next: boolean) {
  if (expanded === next) return;
  expanded = next;
  emit();
}

export function isShareExpanded() {
  return expanded;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** للكومبوننتات: true وقت تجهيز البوستر. */
export function useShareExpanded(): boolean {
  return useSyncExternalStore(subscribe, isShareExpanded, isShareExpanded);
}

/** انتظار بسيط بين خطوات الكابتشر (لازم الصور والليّاوت يخلصوا). */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
