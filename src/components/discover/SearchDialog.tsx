"use client";
import { useState, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import { Clock, Search, Star, X } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { districtZh } from "@/lib/district-zh";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { trpc } from "@/client/trpc";
import { hasChinese, bilingualName } from "@/lib/restaurant-name";

const RECENT_KEY = "district-recent-searches";
const MAX_RECENT = 6;

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable: recents just won't persist.
  }
}

interface SearchDialogProps {
  value: string;
  onSubmit: (search: string) => void;
  renderTrigger: ReactElement;
  triggerContent?: ReactNode;
}

export function SearchDialog({ value, onSubmit, renderTrigger, triggerContent }: SearchDialogProps) {
  const { t, lang } = useTranslation();
  const zh = lang === "zh-TW";

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [recent, setRecent] = useState<string[]>([]);

  const trimmed = useDebouncedValue(draft, 300).trim();
  const preview = trpc.restaurants.search.useQuery({ query: trimmed }, { enabled: trimmed.length >= 2 });

  function submit(query: string) {
    const q = query.trim();
    if (q) {
      const next = [q, ...recent.filter((r) => r !== q)].slice(0, MAX_RECENT);
      setRecent(next);
      writeRecent(next);
    }
    onSubmit(q);
    setOpen(false);
  }

  function clearRecent() {
    setRecent([]);
    writeRecent([]);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setDraft(value);
          setRecent(readRecent());
        }
      }}
    >
      <DialogTrigger render={renderTrigger}>{triggerContent ?? <Search className="w-5 h-5" />}</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="inset-0 top-0 left-0 translate-x-0 max-w-none sm:max-w-none w-full h-dvh rounded-none border-0 shadow-none bg-background p-0 gap-0 flex flex-col overflow-y-auto overflow-x-hidden"
      >
        <DialogTitle className="sr-only">{t("search_title")}</DialogTitle>
        <form
          className="sticky top-0 z-10 bg-background/85 backdrop-blur-xl px-4 pb-2 flex items-center gap-2.5"
          style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}
          onSubmit={(e) => {
            e.preventDefault();
            submit(draft);
          }}
        >
          <label className="glass flex-1 min-w-0 h-11 rounded-full pl-3 pr-2 flex items-center gap-1.5 text-muted-foreground">
            <Search className="w-[18px] h-[18px] shrink-0" strokeWidth={2.2} />
            <input
              type="search"
              enterKeyHint="search"
              placeholder={t("search_placeholder")}
              aria-label={t("search_title")}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
              className="flex-1 min-w-0 bg-transparent text-[17px] text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            />
            {draft && (
              <button
                type="button"
                onClick={() => setDraft("")}
                aria-label={t("clear")}
                className="w-6 h-6 rounded-full bg-[#A8988A] text-background flex items-center justify-center shrink-0"
              >
                <X className="w-3.5 h-3.5" strokeWidth={3} />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("delete_cancel")}
            className="glass w-11 h-11 rounded-full flex items-center justify-center shrink-0 text-foreground"
          >
            <X className="w-4 h-4" strokeWidth={3} />
          </button>
        </form>

        <div className="px-4 pb-10">
          {trimmed.length >= 2 && (
            <>
              <h2 className="px-4 pt-3 pb-1.5 text-[13px] font-normal uppercase text-muted-foreground">{t("search_restaurants")}</h2>
              <div className="rounded-xl bg-card overflow-hidden divide-y divide-border">
                {preview.isFetching ? (
                  <div className="space-y-2 p-2">
                    <Skeleton className="h-12 rounded-md" />
                    <Skeleton className="h-12 rounded-md" />
                  </div>
                ) : preview.isError ? (
                  <p className="px-4 py-3 text-[15px] text-destructive">{t("search_error")}</p>
                ) : preview.data && preview.data.length === 0 ? (
                  <p className="px-4 py-3 text-[15px] text-muted-foreground">{t("search_no_results")}</p>
                ) : (
                  preview.data?.map((r) => {
                    const district = zh
                      ? (hasChinese(r.district_zh) ? r.district_zh! : districtZh(r.district) ?? r.district)
                      : r.district;
                    const rating = r.rating_aggregate != null ? parseFloat(r.rating_aggregate).toFixed(1) : null;
                    return (
                      <Link
                        key={r.id}
                        href={`/restaurants/${r.id}`}
                        onClick={() => submit(draft)}
                        className="flex items-center gap-3 px-4 py-2.5"
                      >
                        <span className="flex-1 min-w-0">
                          <span className="block truncate text-[17px] font-semibold">{bilingualName(r.name, r.name_zh)}</span>
                          {district && <span className="block truncate text-[15px] text-muted-foreground">{district}</span>}
                        </span>
                        {rating != null && (
                          <span className="flex shrink-0 items-center gap-1 text-[15px] font-semibold">
                            <Star className="w-3.5 h-3.5 fill-primary text-primary" />
                            {rating}
                          </span>
                        )}
                      </Link>
                    );
                  })
                )}
              </div>
            </>
          )}

          {recent.length > 0 && (
            <>
              <div className="px-4 pt-5 pb-1.5 flex justify-between text-[13px]">
                <h2 className="font-normal uppercase text-muted-foreground">{t("search_recent")}</h2>
                <button type="button" onClick={clearRecent} className="text-primary">
                  {t("clear")}
                </button>
              </div>
              <div className="rounded-xl bg-card overflow-hidden divide-y divide-border">
                {recent.map((q) => (
                  <button key={q} type="button" onClick={() => submit(q)} className="w-full min-h-11 px-4 flex items-center gap-3 text-left text-[17px]">
                    <Clock className="w-[18px] h-[18px] text-[#A8988A] shrink-0" strokeWidth={2} />
                    <span className="truncate">{q}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <p className="px-4 pt-3 text-[13px] leading-[18px] text-muted-foreground">{t("search_hint")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
