"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ActivityFeed } from "@/components/activity/ActivityFeed";
import { GlassCircleButton } from "./GlassCircleButton";
import { IosSwitch } from "./IosSwitch";
import { cn } from "@/lib/utils";
import { useTranslation, type Language } from "@/lib/i18n";
import { useLocation } from "@/client/hooks/useLocation";
import { useAiEnabled } from "@/client/hooks/useAiEnabled";

function SectionHeader({ children }: { children: React.ReactNode }) {
  return <h2 className="px-4 pt-5 pb-1.5 text-[13px] font-normal uppercase text-muted-foreground">{children}</h2>;
}

export function MoreView() {
  const { t, lang, setLang } = useTranslation();
  const router = useRouter();
  const location = useLocation();
  const [aiEnabled, setAiEnabled] = useAiEnabled();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error(t("logout_error"));
      setIsLoggingOut(false);
    }
  }

  const languages: { value: Language; label: string }[] = [
    { value: "en", label: "English" },
    { value: "zh-TW", label: "繁體中文" },
  ];

  return (
    <div className="min-h-dvh pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]">
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl pt-safe">
        <h1 className="h-14 flex items-center justify-center text-[17px] font-semibold tracking-tight">
          {t("more_title")}
        </h1>
      </header>

      <div className="px-4">
        <SectionHeader>{t("settings_section")}</SectionHeader>
        <div className="rounded-xl bg-card overflow-hidden divide-y divide-border text-[17px]">
          <div className="min-h-12 px-4 flex items-center justify-between gap-3">
            <span>{t("settings_language")}</span>
            <div role="radiogroup" aria-label={t("settings_language")} className="grid grid-cols-2 gap-0.5 p-0.5 rounded-full bg-muted w-[168px]">
              {languages.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={lang === value}
                  onClick={() => setLang(value)}
                  className={cn(
                    "h-8 rounded-full text-[13px] transition-colors",
                    lang === value ? "bg-card font-semibold shadow-[0_1px_3px_rgba(60,40,20,0.18)]" : "font-medium text-foreground/80"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="min-h-12 px-4 flex items-center justify-between gap-3">
            <span>{t("settings_use_location")}</span>
            {location.loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            ) : (
              <IosSwitch
                label={t("settings_use_location")}
                checked={location.granted === true}
                onChange={(on) => (on ? location.request() : location.clear())}
              />
            )}
          </label>
          <button
            type="button"
            onClick={() => setConfirmLogoutOpen(true)}
            disabled={isLoggingOut}
            className="w-full min-h-12 px-4 text-left text-destructive disabled:opacity-50"
          >
            {t("logout_confirm_button")}
          </button>
        </div>

        <SectionHeader>{t("ai_section")}</SectionHeader>
        <div className="rounded-xl bg-card overflow-hidden text-[17px]">
          <label className="min-h-12 px-4 flex items-center gap-3">
            <span aria-hidden="true" className="w-[30px] h-[30px] rounded-lg bg-accent flex items-center justify-center shrink-0">
              <Sparkles className="w-[18px] h-[18px] text-primary" strokeWidth={1.9} />
            </span>
            <span className="flex-1">{t("ai_pick_toggle")}</span>
            <IosSwitch label={t("ai_pick_toggle")} checked={aiEnabled} onChange={setAiEnabled} />
          </label>
        </div>
        <p className="px-4 pt-1.5 text-[13px] leading-[18px] text-muted-foreground">{t("ai_pick_note")}</p>

        <SectionHeader>{t("history_section")}</SectionHeader>
        <ActivityFeed />
      </div>

      <GlassCircleButton
        side="left"
        aria-label={t("back")}
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/discover"))}
      >
        <ChevronLeft className="w-6 h-6" strokeWidth={2.4} />
      </GlassCircleButton>

      <Dialog open={confirmLogoutOpen} onOpenChange={setConfirmLogoutOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("logout_title")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("logout_confirm")}</p>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setConfirmLogoutOpen(false)}
              className="flex-1 py-1.5 rounded-md border border-border text-sm font-medium hover:bg-muted transition-colors"
            >
              {t("delete_cancel")}
            </button>
            <button
              type="button"
              onClick={() => { setConfirmLogoutOpen(false); void handleLogout(); }}
              disabled={isLoggingOut}
              className="flex-1 py-1.5 rounded-md bg-destructive text-destructive-foreground text-sm font-semibold hover:bg-destructive/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {isLoggingOut && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {t("logout_confirm_button")}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
