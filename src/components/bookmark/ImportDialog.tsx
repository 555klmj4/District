"use client";
import { useState, type ReactElement } from "react";
import { Plus, Link2, Search, Loader2, Star, X, Check, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { trpc } from "@/client/trpc";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { cn } from "@/lib/utils";
import { TAG_COLORS, sortColorTags, type TagColor } from "@/lib/colors";
import { bilingualName } from "@/lib/restaurant-name";
import { BranchSuggestions } from "./BranchSuggestions";

function extractUrl(text: string): string {
  if (/^https?:\/\/\S+$/.test(text.trim())) return text.trim();
  const match = text.match(/https?:\/\/[^\s]+/);
  return match ? match[0]! : text;
}

interface ImportDialogProps {
  renderTrigger?: ReactElement;
  iconOnly?: boolean;
}

export function ImportDialog({ renderTrigger, iconOnly }: ImportDialogProps = {}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"link" | "search">("link");
  const [url, setUrl] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [branchesFor, setBranchesFor] = useState<{ id: string; name: string } | null>(null);
  const [colors, setColors] = useState<TagColor[]>([]);
  const { t } = useTranslation();

  const utils = trpc.useUtils();

  const showBranches = (data: { restaurant_id: string; restaurant: { name: string }; was_duplicate: boolean }) => {
    const { name } = data.restaurant;
    toast.success(data.was_duplicate ? `Already saved: ${name}` : `Saved: ${name}`);
    setBranchesFor({ id: data.restaurant_id, name });
  };

  const finish = () => {
    setUrl("");
    setSearchQuery("");
    setSelectedPlaceId(null);
    setBranchesFor(null);
    setColors([]);
    setOpen(false);
    // Defer the list refetch/re-render to its own tick so it can't block the
    // browser from painting the dialog-closed state in the same frame — on a
    // large list this re-render is heavy enough to make the dialog appear to
    // hang for several seconds even though the mutation already resolved.
    setTimeout(() => {
      void utils.restaurants.list.invalidate();
    }, 0);
  };

  const importMutation = trpc.ingestion.importUrl.useMutation({
    onSuccess: showBranches,
    onError: (err) => {
      toast.error(err.message ?? "Failed to import restaurant");
    },
  });

  const importByPlaceIdMutation = trpc.ingestion.importByPlaceId.useMutation({
    onSuccess: showBranches,
    onError: (err) => {
      toast.error(err.message ?? "Failed to import restaurant");
      setSelectedPlaceId(null);
    },
  });

  const handleImport = () => {
    if (!url.trim()) return;
    importMutation.mutate({ url: url.trim(), colors });
  };

  const handleSelectResult = (placeId: string) => {
    if (importByPlaceIdMutation.isPending) return;
    setSelectedPlaceId(placeId);
    importByPlaceIdMutation.mutate({ placeId, colors });
  };

  const debouncedUrl = useDebouncedValue(url, 400).trim();
  const previewable = /^https?:\/\/\S+$/.test(debouncedUrl);
  const preview = trpc.ingestion.previewUrl.useQuery(
    { url: debouncedUrl },
    { enabled: open && mode === "link" && previewable && !branchesFor, retry: false, staleTime: 10 * 60_000 }
  );

  const debouncedQuery = useDebouncedValue(searchQuery, 350);
  const trimmedQuery = debouncedQuery.trim();
  const searchResults = trpc.ingestion.searchByName.useQuery(
    { query: trimmedQuery },
    { enabled: trimmedQuery.length >= 2 }
  );

  const isPending = importMutation.isPending;
  const canAdd = !!url.trim() && !isPending && !preview.isError;

  const colourRow = (
    <section>
      <h3 className="px-4 pb-1.5 pt-4 text-[13px] uppercase text-muted-foreground">{t("import_color_tags")}</h3>
      <div className="rounded-xl bg-card px-3.5 py-3 flex items-center justify-between">
        {TAG_COLORS.map((color) => {
          const active = colors.includes(color.id);
          return (
            <button
              key={color.id}
              type="button"
              onClick={() =>
                setColors((prev) =>
                  sortColorTags(prev.includes(color.id) ? prev.filter((c) => c !== color.id) : [...prev, color.id])
                )
              }
              className="w-7 h-7 rounded-full flex items-center justify-center touch-manipulation"
              style={{
                backgroundColor: color.hex,
                boxShadow: active ? `0 0 0 2px var(--card), 0 0 0 4px ${color.hex}` : undefined,
              }}
              aria-label={color.id}
              aria-pressed={active}
            >
              {active && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />}
            </button>
          );
        })}
      </div>
    </section>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setUrl("");
          setSearchQuery("");
          setSelectedPlaceId(null);
          setColors([]);
          if (branchesFor) {
            setBranchesFor(null);
            setTimeout(() => {
              void utils.restaurants.list.invalidate();
            }, 0);
          }
        }
      }}
    >
      <DialogTrigger render={renderTrigger ?? <Button className="gap-2" />}>
        {iconOnly ? (
          <Plus className="w-6 h-6" strokeWidth={2.4} />
        ) : (
          <>
            <Plus className="w-4 h-4" />
            {t("add_restaurant")}
          </>
        )}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="glass-sheet top-auto left-2 right-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom,0px))] translate-x-0 w-auto max-w-none sm:max-w-none rounded-[34px] border-0 p-0 gap-0 flex flex-col max-h-[88dvh] overflow-y-auto overflow-x-hidden overscroll-contain"
      >
        <div aria-hidden="true" className="mx-auto mt-1.5 h-[5px] w-9 rounded-full bg-[#D3C5A8]" />
        <div className="h-[60px] px-3 grid grid-cols-[44px_1fr_auto] items-center gap-2">
          <DialogClose
            render={<button type="button" className="glass w-11 h-11 rounded-full flex items-center justify-center" />}
            aria-label={t("delete_cancel")}
          >
            <X className="w-4 h-4" strokeWidth={3} />
          </DialogClose>
          <DialogTitle className="text-center text-[17px] font-semibold">{t("add_restaurant")}</DialogTitle>
          {!branchesFor && mode === "link" ? (
            <button
              type="button"
              onClick={handleImport}
              disabled={!canAdd}
              className="glass-primary h-11 min-w-11 px-4 rounded-full text-[17px] font-semibold flex items-center justify-center disabled:opacity-40"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : t("import_add")}
            </button>
          ) : (
            <span className="w-11" aria-hidden="true" />
          )}
        </div>

        <div className="px-4 pb-6">
        {branchesFor ? (
          <BranchSuggestions
            restaurantId={branchesFor.id}
            restaurantName={branchesFor.name}
            onDone={finish}
            colors={colors}
          />
        ) : (
          <>
            <div role="tablist" className="glass rounded-full p-[3px] grid grid-cols-2 gap-[3px] mt-1">
              {(["link", "search"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "h-[30px] rounded-full text-[14px] transition-colors",
                    mode === m ? "bg-card font-semibold shadow-[0_2px_6px_rgba(43,26,16,0.12)]" : "text-foreground"
                  )}
                >
                  {m === "link" ? t("import_tab_link") : t("import_tab_search")}
                </button>
              ))}
            </div>

            {mode === "link" ? (
              <>
                <div className="glass mt-4 h-11 rounded-full pl-3 pr-1.5 flex items-center gap-2">
                  <Link2 className="w-[18px] h-[18px] shrink-0 text-muted-foreground" />
                  <input
                    type="url"
                    inputMode="url"
                    placeholder={t("import_placeholder")}
                    aria-label={t("import_tab_link")}
                    className="flex-1 min-w-0 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground"
                    value={url}
                    onChange={(e) => setUrl(extractUrl(e.target.value))}
                    onKeyDown={(e) => e.key === "Enter" && canAdd && handleImport()}
                    disabled={isPending}
                  />
                  {url ? (
                    <button
                      type="button"
                      onClick={() => setUrl("")}
                      aria-label={t("clear")}
                      className="w-6 h-6 mr-1 rounded-full bg-[#A8988A] text-background flex items-center justify-center shrink-0"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={3} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        const text = await navigator.clipboard.readText().catch(() => "");
                        if (text) setUrl(extractUrl(text));
                      }}
                      className="h-8 px-3 rounded-full bg-primary/[0.13] text-primary text-[15px] font-semibold shrink-0"
                    >
                      {t("import_paste")}
                    </button>
                  )}
                </div>
                <p className="px-4 pt-1.5 text-[13px] leading-[18px] text-muted-foreground">{t("import_supported")}</p>

                {previewable && (
                  <section>
                    <h3 className="px-4 pb-1.5 pt-4 text-[13px] uppercase text-muted-foreground">{t("import_found")}</h3>
                    <div className="rounded-xl bg-card px-4 py-3">
                      {preview.isFetching ? (
                        <div className="space-y-2">
                          <Skeleton className="h-5 w-2/3 rounded-md" />
                          <Skeleton className="h-4 w-1/2 rounded-md" />
                        </div>
                      ) : preview.isError ? (
                        <p className="text-[15px] text-destructive">{preview.error.message}</p>
                      ) : preview.data ? (
                        <div className="flex items-start gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-[17px] font-semibold leading-snug">
                              {bilingualName(preview.data.name, preview.data.name_zh)}
                            </p>
                            <p className="text-[15px] text-muted-foreground truncate">
                              {[preview.data.cuisine, preview.data.district].filter(Boolean).join(" · ")}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted-foreground">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{preview.data.address}</span>
                            </p>
                            {preview.data.already_saved && (
                              <p className="mt-1 text-[13px] font-semibold text-primary">{t("import_already_saved")}</p>
                            )}
                          </div>
                          {preview.data.rating != null && (
                            <span className="flex items-center gap-1 text-[15px] font-semibold shrink-0">
                              <Star className="w-3.5 h-3.5 fill-primary text-primary" />
                              {preview.data.rating.toFixed(1)}
                            </span>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </section>
                )}

                {colourRow}
              </>
            ) : (
              <>
                <div className="glass mt-4 h-11 rounded-full px-3 flex items-center gap-2">
                  <Search className="w-[18px] h-[18px] shrink-0 text-muted-foreground" strokeWidth={2.2} />
                  <input
                    type="search"
                    enterKeyHint="search"
                    placeholder={t("import_search_placeholder")}
                    aria-label={t("import_tab_search")}
                    className="flex-1 min-w-0 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    disabled={importByPlaceIdMutation.isPending}
                  />
                </div>

                {trimmedQuery.length >= 2 && (
                  <section>
                    <h3 className="px-4 pb-1.5 pt-4 text-[13px] uppercase text-muted-foreground">{t("import_results")}</h3>
                    <div className="rounded-xl bg-card overflow-hidden divide-y divide-border">
                      {searchResults.isFetching ? (
                        <div className="space-y-2 p-2">
                          <Skeleton className="h-12 rounded-md" />
                          <Skeleton className="h-12 rounded-md" />
                          <Skeleton className="h-12 rounded-md" />
                        </div>
                      ) : searchResults.isError ? (
                        <p className="px-4 py-3 text-[15px] text-destructive">{t("import_search_error")}</p>
                      ) : searchResults.data && searchResults.data.length === 0 ? (
                        <p className="px-4 py-3 text-[15px] text-muted-foreground">{t("import_search_no_results")}</p>
                      ) : (
                        searchResults.data?.map((r) => {
                          const isImportingThis = importByPlaceIdMutation.isPending && selectedPlaceId === r.placeId;
                          const isImportingOther = importByPlaceIdMutation.isPending && selectedPlaceId !== r.placeId;
                          return (
                            <button
                              key={r.placeId}
                              type="button"
                              onClick={() => handleSelectResult(r.placeId)}
                              disabled={importByPlaceIdMutation.isPending}
                              className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left", isImportingOther && "opacity-40")}
                            >
                              <span className="flex-1 min-w-0">
                                <span className="block truncate text-[17px] font-semibold">{bilingualName(r.name, r.name_zh)}</span>
                                <span className="block truncate text-[15px] text-muted-foreground">
                                  {r.rating != null && (
                                    <>
                                      <Star className="inline w-3 h-3 -mt-0.5 mr-0.5 fill-primary text-primary" />
                                      {r.rating} ·{" "}
                                    </>
                                  )}
                                  {r.address}
                                </span>
                              </span>
                              <span
                                aria-hidden="true"
                                className="w-8 h-8 rounded-full bg-primary/[0.13] text-primary flex items-center justify-center shrink-0"
                              >
                                {isImportingThis ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" strokeWidth={2.6} />}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </section>
                )}

                {colourRow}
              </>
            )}
          </>
        )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
