"use client";
import Link from "next/link";
import { Ellipsis } from "lucide-react";
import { BottomNav } from "./BottomNav";
import { useHideOnScroll } from "@/client/hooks/useHideOnScroll";
import { cn } from "@/lib/utils";
import { useTranslation, type TranslationKey } from "@/lib/i18n";

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  titleKey?: TranslationKey;
  showBottomNav?: boolean;
  // Slide the header (title and … button) away while scrolling down.
  hideHeaderOnScroll?: boolean;
}

export function PageShell({
  children,
  className,
  titleKey = "app_title",
  showBottomNav = true,
  hideHeaderOnScroll = true,
}: PageShellProps) {
  const { t } = useTranslation();
  const hidden = useHideOnScroll(hideHeaderOnScroll);

  return (
    <div className="flex flex-col min-h-dvh">
      <header
        className={cn(
          "sticky top-0 z-40 bg-background/80 backdrop-blur-xl pt-safe motion-safe:transition-transform motion-safe:duration-200",
          hidden && "-translate-y-full"
        )}
      >
        <div className="h-14 px-4 grid grid-cols-[44px_1fr_44px] items-center">
          <Link
            href="/more"
            aria-label={t("more_title")}
            className="glass w-11 h-11 rounded-full flex items-center justify-center text-primary"
          >
            <Ellipsis className="w-5 h-5" strokeWidth={2.2} />
          </Link>
          <h1 className="text-center text-base font-semibold tracking-tight truncate">
            {t(titleKey)}
          </h1>
          <span aria-hidden="true" />
        </div>
      </header>
      <main className={cn("flex-1 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] pt-2", className)}>{children}</main>
      {showBottomNav && <BottomNav />}
    </div>
  );
}
