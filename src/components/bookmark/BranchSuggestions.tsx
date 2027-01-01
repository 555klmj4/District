"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/client/trpc";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { bilingualName } from "@/lib/restaurant-name";
import type { TagColor } from "@/lib/colors";
import {
  REGIONS,
  REGION_COLORS,
  REGION_ZH,
  districtToRegion,
  districtZh,
  type Region,
} from "@/lib/district-zh";

interface BranchSuggestionsProps {
  restaurantId: string;
  restaurantName: string;
  onDone: () => void;
  // Called instead of onDone when there is nothing to show; defaults to onDone.
  onEmpty?: (reason: "none" | "error") => void;
  // Colour tags to give each branch added from here.
  colors?: TagColor[];
}

export function BranchSuggestions({ restaurantId, restaurantName, onDone, onEmpty, colors }: BranchSuggestionsProps) {
  const { lang, t } = useTranslation();
  const zh = lang === "zh-TW";
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const doneRef = useRef(false);

  const branches = trpc.ingestion.findBranches.useQuery(
    { restaurantId },
    // Always ask the server: a cached or persisted empty result would close
    // the dialog before a fresh search could return branches.
    { retry: false, refetchOnWindowFocus: false, staleTime: 0, gcTime: 0 }
  );

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  const emptyReason = !branches.isFetchedAfterMount
    ? null
    : branches.isError
      ? "error"
      : branches.isSuccess && branches.data.length === 0
        ? "none"
        : null;
  useEffect(() => {
    if (emptyReason && !doneRef.current) {
      doneRef.current = true;
      if (onEmpty) onEmpty(emptyReason);
      else onDone();
    }
  }, [emptyReason, onDone, onEmpty]);

  const importBranches = trpc.ingestion.importBranches.useMutation({
    onSuccess: ({ added, duplicates, failed }) => {
      let message = `${t("branches_added")} ${added}`;
      if (duplicates > 0) message += ` · ${duplicates} ${t("branches_already_saved")}`;
      if (failed > 0) message += ` · ${failed} ${t("branches_failed")}`;
      if (added > 0) toast.success(message);
      else toast.error(message);
      finish();
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to add branches");
    },
  });

  if (!branches.data || branches.data.length === 0) {
    return (
      <div className="min-w-0 space-y-3 pt-2">
        <p className="px-4 text-[15px] text-muted-foreground flex items-center gap-1.5">
          <Loader2 className="w-4 h-4 animate-spin" />
          {t("branches_checking")}
        </p>
        <div className="space-y-2">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
        <button type="button" onClick={finish} className="glass w-full h-11 rounded-full text-[17px]">
          {t("branches_skip")}
        </button>
      </div>
    );
  }

  const items = branches.data;
  const groups = new Map<Region | null, typeof items>();
  for (const region of [...REGIONS, null]) groups.set(region, []);
  for (const b of items) groups.get(districtToRegion(b.district))!.push(b);

  const selectable = items.filter((b) => !b.saved);
  const allSelected = selectable.length > 0 && selected.size === selectable.length;
  const toggle = (placeId: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(placeId)) next.delete(placeId);
      else next.add(placeId);
      return next;
    });
  const isPending = importBranches.isPending;

  const checkCircle = (on: boolean, saved: boolean) => (
    <span
      aria-hidden="true"
      className={cn(
        "w-[22px] h-[22px] rounded-full shrink-0 flex items-center justify-center border-[1.5px]",
        on ? "bg-primary border-primary text-primary-foreground" : "border-[#C4B396]",
        saved && "bg-[#C4B396] border-[#C4B396]"
      )}
    >
      {on && <Check className="w-3 h-3" strokeWidth={3.5} />}
    </span>
  );

  return (
    <div className="min-w-0 pt-1">
      <div className="px-4 pb-1.5 flex items-center justify-between gap-2 text-[13px]">
        <p className="uppercase text-muted-foreground min-w-0 truncate">
          {t("branches_title")} {restaurantName}
        </p>
        <button
          type="button"
          className="shrink-0 text-primary font-semibold disabled:opacity-40"
          disabled={isPending || selectable.length === 0}
          onClick={() => setSelected(allSelected ? new Set() : new Set(selectable.map((b) => b.placeId)))}
          aria-pressed={allSelected}
        >
          {t("branches_select_all")}
        </button>
      </div>

      <div className="max-h-[45dvh] overflow-y-auto space-y-3">
        {[...groups.entries()]
          .filter(([, list]) => list.length > 0)
          .map(([region, list]) => (
            <section key={region ?? "other"}>
              <h3
                className={cn(
                  "px-4 pb-1.5 pt-1 text-[13px] font-bold uppercase tracking-[0.3px]",
                  region ? REGION_COLORS[region].text : "text-muted-foreground"
                )}
              >
                {region ? (zh ? REGION_ZH[region] : region) : t("branches_region_other")}
              </h3>
              <div className="rounded-xl bg-card overflow-hidden divide-y divide-border">
                {list.map((b) => {
                  const on = b.saved || selected.has(b.placeId);
                  return (
                    <label
                      key={b.placeId}
                      className={cn("flex items-center gap-3 px-4 py-2.5", b.saved ? "opacity-50" : "cursor-pointer")}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        disabled={isPending || b.saved}
                        onChange={() => toggle(b.placeId)}
                      />
                      {checkCircle(on, b.saved)}
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-[17px] font-semibold">{bilingualName(b.name, b.name_zh)}</span>
                          {b.saved && (
                            <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                              {t("branches_saved_label")}
                            </span>
                          )}
                        </span>
                        <span className="flex min-w-0 items-center gap-1 text-[15px] text-muted-foreground">
                          {b.district && (
                            <>
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="shrink-0">{zh ? districtZh(b.district) ?? b.district : b.district}</span>
                              <span className="shrink-0">·</span>
                            </>
                          )}
                          <span className="min-w-0 truncate">{b.address}</span>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={finish}
          disabled={isPending}
          className="glass h-11 rounded-full text-[17px] disabled:opacity-40"
        >
          {t("branches_skip")}
        </button>
        <button
          type="button"
          onClick={() => importBranches.mutate({ placeIds: [...selected], colors })}
          disabled={selected.size === 0 || isPending}
          className="glass-primary h-11 rounded-full text-[17px] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
        >
          {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
          {t("branches_add")} ({selected.size})
        </button>
      </div>
    </div>
  );
}
