"use client";
import { useState } from "react";
import { Sparkles, ArrowUp, Loader2, SquarePen } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { RecommendationCard } from "./RecommendationCard";
import { GlassCircleButton } from "@/components/layout/GlassCircleButton";
import { trpc } from "@/client/trpc";
import { useLocation } from "@/client/hooks/useLocation";
import { toast } from "sonner";
import { useTranslation, type TranslationKey } from "@/lib/i18n";
import type { ScoredCandidate } from "@/shared/types/recommendation";

const PROMPT_CHIPS: { label: TranslationKey; query: TranslationKey; openNow?: boolean; nearby?: boolean }[] = [
  { label: "ai_chip_dinner", query: "ai_chip_dinner_q", nearby: true },
  { label: "ai_chip_new", query: "ai_chip_new_q" },
  { label: "ai_chip_late", query: "ai_chip_late_q", openNow: true },
];

export function RecommendationChat() {
  const location = useLocation();
  const { t } = useTranslation();
  const [draft, setDraft] = useState("");
  const [openNow, setOpenNow] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const [result, setResult] = useState<{
    historyId: string;
    candidates: ScoredCandidate[];
    explanation: string | null;
  } | null>(null);

  const generate = trpc.recommendations.generate.useMutation({
    onSuccess: (data) => {
      setResult({ historyId: data.history_id, candidates: data.candidates, explanation: data.explanation });
    },
    onError: (err) => {
      if (err.data?.code === "PRECONDITION_FAILED") toast.info(err.message);
      else toast.error(err.message ?? "Failed to get recommendations");
    },
  });

  const ask = (query: string, opts: { openNow?: boolean; nearby?: boolean } = {}) => {
    if (generate.isPending) return;
    if (opts.nearby && location.lat == null) location.request();
    const q = query.trim();
    setAsked(q || t("suggest"));
    setResult(null);
    setDraft("");
    generate.mutate({
      query: q || undefined,
      lat: location.lat ?? undefined,
      lng: location.lng ?? undefined,
      open_now: opts.openNow ?? openNow,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      limit: 5,
    });
  };

  const reset = () => {
    setAsked(null);
    setResult(null);
    setDraft("");
    generate.reset();
  };

  const isLoading = generate.isPending;

  return (
    <div className="px-4 pb-24">
      <p className="text-[15px] text-muted-foreground">{t("ai_subtitle")}</p>
      <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 py-1">
        <button
          type="button"
          aria-pressed={openNow}
          onClick={() => setOpenNow((v) => !v)}
          className={cn(
            "h-[30px] px-3 rounded-full text-[15px] whitespace-nowrap shrink-0",
            openNow ? "glass-primary font-semibold" : "glass"
          )}
        >
          {t("open_now")}
        </button>
        {PROMPT_CHIPS.map((c) => (
          <button
            key={c.label}
            type="button"
            disabled={isLoading}
            onClick={() => ask(t(c.query), { openNow: c.openNow || openNow, nearby: c.nearby })}
            className="glass h-[30px] px-3 rounded-full text-[15px] whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {t(c.label)}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {asked && (
          <div className="flex justify-end">
            <p className="max-w-[80%] rounded-[20px] rounded-br-md bg-primary text-primary-foreground px-4 py-2 text-[17px] leading-snug">
              {asked}
            </p>
          </div>
        )}

        {isLoading && (
          <div className="space-y-3">
            <div className="max-w-[80%] rounded-[20px] rounded-bl-md bg-card px-4 py-3 flex items-center gap-2 text-[15px] text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              {t("thinking")}
            </div>
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-36 rounded-xl" />
            ))}
          </div>
        )}

        {!isLoading && result && (
          <>
            {result.explanation && (
              <div className="max-w-[88%] rounded-[20px] rounded-bl-md bg-card px-4 py-3">
                <div className="flex items-center gap-1.5 mb-1 text-[13px] font-semibold text-primary">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t("ai_insight")}
                </div>
                <p className="text-[17px] leading-snug">{result.explanation}</p>
              </div>
            )}
            {result.candidates.map((candidate, i) => (
              <RecommendationCard
                key={candidate.restaurant.id}
                candidate={candidate}
                historyId={result.historyId}
                rank={i + 1}
              />
            ))}
          </>
        )}

        {!isLoading && !asked && (
          <div className="text-center py-12 text-muted-foreground">
            <div className="w-14 h-14 rounded-full bg-accent flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-7 h-7 text-primary" />
            </div>
            <p className="font-semibold text-foreground">{t("ai_advisor_title")}</p>
            <p className="text-[15px] mt-1 max-w-xs mx-auto">{t("ai_advisor_body")}</p>
          </div>
        )}
      </div>

      {/* Composer: floating glass capsule above the bottom row */}
      <form
        className="glass fixed left-4 right-4 z-40 h-12 rounded-full pl-4 pr-1.5 flex items-center gap-2"
        style={{ bottom: "calc(0.75rem + 58px + 12px + env(safe-area-inset-bottom, 0px))" }}
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <input
          placeholder={t("query_placeholder")}
          aria-label={t("query_placeholder")}
          className="flex-1 min-w-0 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={isLoading}
          enterKeyHint="send"
        />
        <button
          type="submit"
          disabled={isLoading}
          aria-label={t("suggest")}
          className="glass-primary w-9 h-9 rounded-full flex items-center justify-center shrink-0 disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-5 h-5" strokeWidth={2.6} />}
        </button>
      </form>

      <GlassCircleButton side="right" aria-label={t("ai_new_chat")} onClick={reset}>
        <SquarePen className="w-5 h-5" strokeWidth={2.1} />
      </GlassCircleButton>
    </div>
  );
}
