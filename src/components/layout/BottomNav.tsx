"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { List, Sparkles, Map } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { useAiEnabled } from "@/client/hooks/useAiEnabled";
import { useHideOnScroll } from "@/client/hooks/useHideOnScroll";

export const BOTTOM_BAR_OFFSET = "calc(0.75rem + env(safe-area-inset-bottom, 0px))";

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const [aiEnabled] = useAiEnabled();
  const hidden = useHideOnScroll();

  const items = [
    { href: "/discover", labelKey: "nav_discover" as const, icon: List },
    ...(aiEnabled ? [{ href: "/recommend", labelKey: "nav_ai_pick" as const, icon: Sparkles }] : []),
    { href: "/map", labelKey: "nav_map" as const, icon: Map },
  ];

  return (
    <nav
      className={cn(
        "fixed inset-x-0 z-50 flex justify-center pointer-events-none motion-safe:transition-transform motion-safe:duration-200",
        hidden && "translate-y-[calc(100%+3rem)]"
      )}
      style={{ bottom: BOTTOM_BAR_OFFSET }}
    >
      <div className="glass flex items-center gap-0.5 h-[58px] px-1.5 rounded-full pointer-events-auto">
        {items.map(({ href, labelKey, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-label={t(labelKey)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center justify-center w-[62px] h-[46px] rounded-full transition-colors",
                active ? "bg-primary/[0.13] text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-6 h-6" strokeWidth={active ? 2.2 : 1.8} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
