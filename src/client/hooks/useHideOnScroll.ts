"use client";
import { useEffect, useState } from "react";

const THRESHOLD = 8;
const IDLE_MS = 900;

// True while the user is scrolling content down (any scroll container, not
// only the window), false when they scroll up, reach an edge, or pause.
export function useHideOnScroll(enabled = true): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const last = new WeakMap<EventTarget, number>();
    let idle: ReturnType<typeof setTimeout> | undefined;
    let raf = 0;

    const onScroll = (e: Event) => {
      const target = e.target === document ? document.scrollingElement : (e.target as Element | null);
      if (!target || !(target instanceof Element)) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const top = target.scrollTop;
        const prev = last.get(target) ?? top;
        last.set(target, top);
        const atTop = top <= 0;
        const atBottom = top + target.clientHeight >= target.scrollHeight - 2;
        if (atTop || atBottom) setHidden(false);
        else if (top - prev > THRESHOLD) setHidden(true);
        else if (prev - top > THRESHOLD) setHidden(false);
        clearTimeout(idle);
        idle = setTimeout(() => setHidden(false), IDLE_MS);
      });
    };

    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      cancelAnimationFrame(raf);
      clearTimeout(idle);
    };
  }, [enabled]);

  return enabled && hidden;
}
