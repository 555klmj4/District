"use client";
import Link from "next/link";
import { Ellipsis } from "lucide-react";
import { BottomNav } from "./BottomNav";
import { useHideOnScroll } from "@/client/hooks/useHideOnScroll";
import { useEffect, useState } from "react";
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
  // At the top of the page the header is transparent, so it doesn't paint a
  // band over the shadows of the search field below it; it gets its frosted
  // background once content scrolls underneath.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="flex flex-col min-h-dvh">
      <header
        className={cn(
          "sticky top-0 z-40 pt-safe motion-safe:transition-[transform,background-color] motion-safe:duration-200",
          scrolled && "bg-background/80 backdrop-blur-xl",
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
