"use client";
import type { ButtonHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";
import { useHideOnScroll } from "@/client/hooks/useHideOnScroll";
import { BOTTOM_BAR_OFFSET } from "./BottomNav";

interface GlassCircleButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  side: "left" | "right";
  active?: boolean;
  variant?: "glass" | "primary";
  // Bottom offset override, e.g. to stack a second button above this one.
  bottom?: string;
  ref?: Ref<HTMLButtonElement>;
}

export function GlassCircleButton({ side, active, variant = "glass", bottom, className, style, ref, ...props }: GlassCircleButtonProps) {
  const hidden = useHideOnScroll();
  return (
    <button
      ref={ref}
      type="button"
      style={{ bottom: bottom ?? BOTTOM_BAR_OFFSET, ...style }}
      className={cn(
        "fixed z-50 w-[58px] h-[58px] rounded-full flex items-center justify-center motion-safe:transition-transform motion-safe:duration-200",
        side === "left" ? "left-4" : "right-4",
        variant === "primary"
          ? "glass-primary"
          : cn("glass", active ? "text-primary bg-primary/[0.13]" : "text-foreground"),
        hidden && "translate-y-[calc(100%+6rem)]",
        className
      )}
      {...props}
    />
  );
}
