"use client";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BOTTOM_BAR_OFFSET } from "@/components/layout/BottomNav";

// Quick-access bars stacked just above the bottom buttons (colours on top,
// area underneath), within thumb reach. Shared by Discover and Map.
export const QUICK_ACCESS_HEIGHT_PX = 100;

export function QuickAccessStack({ hidden, children }: { hidden?: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        "fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-4 pointer-events-none motion-safe:transition-transform motion-safe:duration-200",
        hidden && "translate-y-[calc(100%+8rem)]"
      )}
      style={{ bottom: `calc(${BOTTOM_BAR_OFFSET} + 58px + 10px)` }}
    >
      {children}
    </div>
  );
}
