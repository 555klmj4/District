"use client";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft, Phone, Globe, CalendarCheck, ExternalLink, Link2, Trash2, Share, Loader2, Store,
  MapPin, Banknote, Clock, Star, Pin, UtensilsCrossed, ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { RatingBadge } from "./RatingBadge";
import { StatusIndicator } from "./StatusIndicator";
import { ColorPicker } from "./ColorPicker";
import { GlassCircleButton } from "@/components/layout/GlassCircleButton";
import { BranchSuggestions } from "@/components/bookmark/BranchSuggestions";
import { trpc } from "@/client/trpc";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { hasChinese, bilingualName } from "@/lib/restaurant-name";
import { colorHex } from "@/lib/colors";
import type { WeeklyHours } from "@/shared/types/restaurant";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/trpc/router";

type RestaurantDetailOutput = inferRouterOutputs<AppRouter>["restaurants"]["getById"];

// Status bar height plus the extra strip iPhone's blur reaches below it.
const STATUS_BAR_COVER = "calc(env(safe-area-inset-top, 0px) + 12px)";

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

const DAY_ABBR: Record<string, { en: string; zh: string }> = {
  mon: { en: "Mon", zh: "週一" },
  tue: { en: "Tue", zh: "週二" },
  wed: { en: "Wed", zh: "週三" },
  thu: { en: "Thu", zh: "週四" },
  fri: { en: "Fri", zh: "週五" },
  sat: { en: "Sat", zh: "週六" },
  sun: { en: "Sun", zh: "週日" },
};

const PLATFORM_LABELS: Record<string, string> = {
  google: "Google Maps",
  openrice: "OpenRice",
  manual: "Manual",
};

interface RestaurantDetailProps {
  id: string;
  initialData?: RestaurantDetailOutput;
  initialDataUpdatedAt?: number;
}


export function RestaurantDetail({ id, initialData, initialDataUpdatedAt }: RestaurantDetailProps) {
  const { t, lang } = useTranslation();
  const zh = lang === "zh-TW";
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showBranches, setShowBranches] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [failedPhotos, setFailedPhotos] = useState<Set<string>>(new Set());

  useEffect(() => { setPhotoIndex(0); setFailedPhotos(new Set()); }, [id]);
  const utils = trpc.useUtils();

  const { data: restaurant, isLoading, isError } = trpc.restaurants.getById.useQuery(
    { id, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    { staleTime: 30_000, initialData, initialDataUpdatedAt },
  );

  const deleteMutation = trpc.restaurants.delete.useMutation({
    onSuccess: () => {
      void utils.restaurants.list.invalidate();
      router.replace("/discover");
    },
    onError: (err) => {
      toast.error(err.message ?? t("delete_error"));
    },
  });

  // Flip the pin on screen straight away; the round trip (and a slow
  // background refresh of the restaurant) shouldn't make the tap look dead.
  const detailInput = { id, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  const starMutation = trpc.stars.toggle.useMutation({
    onMutate: async () => {
      await utils.restaurants.getById.cancel(detailInput);
      const previous = utils.restaurants.getById.getData(detailInput);
      if (previous) utils.restaurants.getById.setData(detailInput, { ...previous, is_starred: !previous.is_starred });
      return { previous };
    },
    onSuccess: (data) => {
      // No success toast here: it would cover the Pin button itself, and the
      // pin already fills in on tap.
      const current = utils.restaurants.getById.getData(detailInput);
      if (current) utils.restaurants.getById.setData(detailInput, { ...current, is_starred: data.starred });
      void utils.restaurants.list.invalidate();
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) utils.restaurants.getById.setData(detailInput, ctx.previous);
      toast.error(err.message ?? "Failed to update pin");
    },
    onSettled: () => {
      void utils.restaurants.getById.invalidate(detailInput);
    },
  });

  const enrichMutation = trpc.ingestion.enrichById.useMutation({
    onSuccess: () => {
      void utils.restaurants.getById.invalidate({ id });
    },
  });

  const sourcePlatforms = restaurant?.sources ?? [];
  const openriceSource = sourcePlatforms.find((s) => s.platform === "openrice");
  // Earliest source row = the platform link the user actually pasted to add
  // this restaurant — supplementary sources (e.g. Google data auto-fetched
  // alongside an OpenRice import) are always inserted after it.
  const originSource = useMemo(
    () => [...sourcePlatforms].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )[0],
    [sourcePlatforms]
  );
  // Non-Google, non-OpenRice links
  const otherLinks = useMemo(
    () => sourcePlatforms.filter((s) => s.platform !== "google" && s.platform !== "openrice"),
    [sourcePlatforms]
  );
  const filteredTags = useMemo(() => {
    if (!restaurant) return [];
    return (restaurant.cuisine_tags ?? []).filter((tag) => {
      const tl = tag.toLowerCase();
      const pl = (restaurant.cuisine_primary ?? "").toLowerCase();
      const zl = (restaurant.cuisine_primary_zh ?? "").toLowerCase();
      return tl !== pl && tl !== zl && !tl.includes(pl) && !pl.includes(tl);
    }).slice(0, 3);
  }, [restaurant]);

  // Auto-refresh Google data when photos or Chinese name are missing, but only
  // if data is stale (>7 days). A missing OpenRice link is checked separately,
  // unstaled — its absence doesn't become "more true" over time the way Google
  // data going stale does, so it shouldn't wait behind the same 7-day gate.
  useEffect(() => {
    if (!restaurant) return;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const googleStale =
      !restaurant.enriched_at || new Date(restaurant.enriched_at).getTime() <= sevenDaysAgo;
    const hasPhotos = sourcePlatforms.some(
      (s) => s.platform === "google" && (s.raw_data as Record<string, unknown> | null)?.photos != null
    );
    const needsGoogleRefresh = googleStale && (!hasPhotos || !restaurant.name_zh);
    const needsOpenRice = !openriceSource;
    const needsEnrich = (needsGoogleRefresh || needsOpenRice) && !!restaurant.google_place_id;
    if (needsEnrich && !enrichMutation.isPending && !enrichMutation.isSuccess) {
      enrichMutation.mutate({ restaurant_id: id });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurant?.id]);

  // A photo that fails to load means its cached Google photo reference has
  // gone stale — unlike "missing entirely", the 7-day gate above can't catch
  // this, so refresh as soon as we observe it (still only once per visit).
  useEffect(() => {
    if (failedPhotos.size === 0 || !restaurant?.google_place_id) return;
    if (!enrichMutation.isPending && !enrichMutation.isSuccess) {
      enrichMutation.mutate({ restaurant_id: id });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failedPhotos]);

  // A solid bar under the clock and battery, as on Discover: iPhone blurs
  // whatever sits there (and a little below), so the photo starts under this
  // bar and scrolls beneath it instead of being smeared by the blur.
  const statusBar = (
    <>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-30 bg-background" style={{ height: STATUS_BAR_COVER }} />
      <div aria-hidden="true" style={{ height: STATUS_BAR_COVER }} />
    </>
  );

  const backButton = (
    <GlassCircleButton
      side="right"
      aria-label={t("back")}
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/discover"))}
    >
      <ChevronLeft className="w-6 h-6" strokeWidth={2.4} />
    </GlassCircleButton>
  );

  if (isLoading) {
    return (
      <div>
        {statusBar}
        <Skeleton className="h-[340px] rounded-none" />
        <div className="px-4 space-y-3 pt-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
        {backButton}
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="px-4 py-16 text-center text-muted-foreground">
        <p>{isError ? t("load_error") : t("not_found")}</p>
        <Link href="/discover" className="text-primary text-sm mt-2 block">
          ← {t("back")}
        </Link>
        {backButton}
      </div>
    );
  }

  const hours = restaurant.hours as WeeklyHours | null;

  const displayName    = (zh && hasChinese(restaurant.name_zh))            ? restaurant.name_zh!            : restaurant.name;
  const displayAddress = (zh && hasChinese(restaurant.address_zh))         ? restaurant.address_zh!         : restaurant.address;
  const displayCuisine = (zh && hasChinese(restaurant.cuisine_primary_zh)) ? restaurant.cuisine_primary_zh! : restaurant.cuisine_primary;
  const titleName = bilingualName(restaurant.name, restaurant.name_zh);
  const secondaryName = zh
    ? (hasChinese(restaurant.name_zh) && restaurant.name !== restaurant.name_zh ? restaurant.name : null)
    : (hasChinese(restaurant.name_zh) ? restaurant.name_zh : null);

  // Newest Google row: after a refresh it holds the current photo references.
  const googleSource = sourcePlatforms
    .filter((s) => s.platform === "google")
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
  const googleRawData = googleSource?.raw_data as Record<string, unknown> | null;
  const googlePhotos = ((googleRawData?.photos as Array<{ name: string }> | undefined) ?? []).slice(0, 10);
  const photos = googlePhotos.map((p, i) => ({ ...p, i })).filter((p) => !failedPhotos.has(p.name));
  const googleReservable = googleRawData?.reservable === true;
  const openriceBookable = (openriceSource?.raw_data as Record<string, unknown> | null)?.has_booking === true;

  const priceRange = googleRawData?.priceRange as {
    startPrice?: { currencyCode?: string; units?: string };
    endPrice?: { currencyCode?: string; units?: string };
  } | undefined;
  const priceRangeStr = (() => {
    if (!priceRange?.startPrice?.units) return null;
    const currency = priceRange.startPrice.currencyCode ?? "";
    const start = priceRange.startPrice.units;
    const end = priceRange.endPrice?.units;
    return end && end !== start ? `${currency} ${start}–${end}` : `${currency} ${start}+`;
  })();

  const openriceUrl = openriceSource?.url
    ?? `https://www.openrice.com/zh/hongkong/restaurants?what=${encodeURIComponent(restaurant.name_zh ?? restaurant.name)}`;

  const googleMapsUrl = restaurant.google_place_id
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(displayName)}&query_place_id=${restaurant.google_place_id}`
    : restaurant.lat && restaurant.lng
    ? `https://www.google.com/maps/search/?api=1&query=${parseFloat(restaurant.lat)},${parseFloat(restaurant.lng)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(displayName)}`;

  const bookUrl = openriceBookable ? openriceUrl : googleReservable ? googleMapsUrl : null;

  const shareOrCopy = (url: string) => {
    setShareOpen(false);
    if (typeof navigator.share === "function") {
      navigator.share({ title: displayName, url }).catch(() => {
        // User cancelled the share sheet; the OS already showed its own UI.
      });
    } else {
      void navigator.clipboard.writeText(url).then(() => toast.success(t("link_copied")));
    }
  };

  const todayKey = DAY_KEYS[(new Date().getDay() + 6) % 7];
  const enDishes = restaurant.signature_dishes ?? [];
  const zhDishes = restaurant.signature_dishes_zh ?? [];
  const primaryDishes = zh && zhDishes.length > 0 ? zhDishes : enDishes.length > 0 ? enDishes : zhDishes;
  const secondaryDishes = zh ? (zhDishes.length > 0 ? enDishes : []) : (enDishes.length > 0 ? zhDishes : []);

  const iconCls = "w-5 h-5 text-primary shrink-0";
  const iconStroke = 1.9;
  const infoRow = "flex gap-3 px-4 py-3 text-base leading-snug";

  const actions = [
    { key: "call", label: t("action_call"), icon: Phone, href: restaurant.phone ? `tel:${restaurant.phone}` : null, external: false },
    { key: "book", label: t("action_book"), icon: CalendarCheck, href: bookUrl, external: true },
    { key: "maps", label: t("action_maps"), icon: MapPin, href: googleMapsUrl, external: true },
    { key: "openrice", label: "OpenRice", icon: ExternalLink, href: openriceUrl, external: true },
  ];

  return (
    <div className="pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]">
      {/* Photo gallery */}
      {statusBar}
      <div className="relative h-[340px] bg-accent overflow-hidden">
        {photos.length > 0 ? (
          <div
            className="flex h-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
            onScroll={(e) => {
              const el = e.currentTarget;
              const idx = Math.round(el.scrollLeft / el.clientWidth);
              setPhotoIndex((prev) => (prev === idx ? prev : idx));
            }}
          >
            {photos.map((photo, n) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.i}
                loading={n === 0 ? "eager" : "lazy"}
                src={`/api/places/photo?name=${encodeURIComponent(photo.name)}&maxWidth=1000`}
                alt={`${displayName} ${n + 1}`}
                className="h-full w-full shrink-0 snap-center object-cover"
                onError={() => setFailedPhotos((prev) => new Set(prev).add(photo.name))}
              />
            ))}
          </div>
        ) : (
          <div className="h-full flex items-center justify-center">
            <UtensilsCrossed className="w-12 h-12 text-primary/40" />
          </div>
        )}

        <div className="absolute right-4 flex gap-2.5" style={{ top: 12 }}>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label={t("delete_restaurant")}
            className="glass w-11 h-11 rounded-full flex items-center justify-center text-destructive"
          >
            <Trash2 className="w-5 h-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => starMutation.mutate({ restaurant_id: restaurant.id })}
            disabled={starMutation.isPending}
            aria-label={restaurant.is_starred ? t("unstar_restaurant") : t("star_restaurant")}
            aria-pressed={!!restaurant.is_starred}
            className="glass w-11 h-11 rounded-full flex items-center justify-center text-primary disabled:opacity-60"
          >
            <Pin className="w-5 h-5" strokeWidth={2} fill={restaurant.is_starred ? "currentColor" : "none"} />
          </button>
        </div>

        {photos.length > 1 && (
          <>
            <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5" aria-hidden="true">
              {photos.map((p, n) => (
                <span key={p.i} className={cn("w-1.5 h-1.5 rounded-full", n === photoIndex ? "bg-white" : "bg-white/50")} />
              ))}
            </div>
            <span className="glass absolute bottom-2.5 right-4 h-6 px-2.5 rounded-full text-xs font-semibold flex items-center">
              {photoIndex + 1} {t("photo_of")} {photos.length}
            </span>
          </>
        )}
      </div>

      {/* Title block */}
      <div className="px-4 pt-4">
        <div className="flex items-start gap-3">
          <h1 className="flex-1 min-w-0 text-2xl font-bold leading-tight tracking-tight">{zh ? displayName : restaurant.name}</h1>
          {(restaurant.color_tags ?? []).length > 0 && (
            <span className="mt-2 flex gap-[5px] shrink-0" aria-label={(restaurant.color_tags ?? []).join(", ")}>
              {(restaurant.color_tags ?? []).map((c) => (
                <span key={c} className="w-3 h-3 rounded-full" style={{ backgroundColor: colorHex(c) }} />
              ))}
            </span>
          )}
        </div>
        {secondaryName && <p className="text-base text-muted-foreground">{secondaryName}</p>}
        <p className="mt-1 text-sm text-muted-foreground">
          {[displayCuisine, ...filteredTags, restaurant.price_level ? "$".repeat(restaurant.price_level) : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <RatingBadge aggregate={restaurant.rating_aggregate} />
          {restaurant.rating_google && (
            <span className="text-muted-foreground">Google {parseFloat(restaurant.rating_google).toFixed(1)}</span>
          )}
          {restaurant.rating_openrice && (
            <span className="text-muted-foreground">OpenRice {parseFloat(restaurant.rating_openrice).toFixed(1)}</span>
          )}
          <StatusIndicator hours={hours} isOpenNow={restaurant.is_open_now} />
        </div>
        {originSource && (
          <a
            href={originSource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground"
          >
            <Link2 className="w-3 h-3" />
            {t("added_via")} {PLATFORM_LABELS[originSource.platform] ?? originSource.platform}
          </a>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 pt-4 grid grid-cols-4 gap-2.5">
        {actions.map(({ key, label, icon: Icon, href, external }) =>
          href ? (
            <a
              key={key}
              href={href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              aria-label={label}
              title={label}
              className="h-14 rounded-xl bg-card flex items-center justify-center text-primary active:bg-accent"
            >
              <Icon className="w-[22px] h-[22px]" strokeWidth={iconStroke} />
            </a>
          ) : (
            <span
              key={key}
              role="link"
              aria-disabled="true"
              aria-label={label}
              title={label}
              className="h-14 rounded-xl bg-card flex items-center justify-center text-primary/35"
            >
              <Icon className="w-[22px] h-[22px]" strokeWidth={iconStroke} />
            </span>
          )
        )}
      </div>

      {/* Info */}
      <div className="mx-4 mt-4 rounded-xl bg-card overflow-hidden divide-y divide-border">
        {priceRangeStr && (
          <div className={infoRow}>
            <Banknote className={iconCls} strokeWidth={iconStroke} aria-label={t("price_label")} />
            <span>{priceRangeStr}</span>
          </div>
        )}
        {displayAddress && (
          <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className={infoRow}>
            <MapPin className={iconCls} strokeWidth={iconStroke} aria-label={t("address_label")} />
            <span className="flex-1">{displayAddress}</span>
          </a>
        )}
        {restaurant.phone && (
          <a href={`tel:${restaurant.phone}`} className={infoRow}>
            <Phone className={iconCls} strokeWidth={iconStroke} aria-label={t("phone_label")} />
            <span className="text-primary">{restaurant.phone}</span>
          </a>
        )}
        {restaurant.website && (
          <a href={restaurant.website} target="_blank" rel="noopener noreferrer" className={infoRow}>
            <Globe className={iconCls} strokeWidth={iconStroke} aria-label={t("website_label")} />
            <span className="text-primary truncate">{restaurant.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span>
          </a>
        )}
        {hours && (
          <div className={infoRow}>
            <Clock className={iconCls} strokeWidth={iconStroke} aria-label={t("hours_section")} />
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 flex-1 text-sm">
              {DAY_KEYS.map((dayKey) => {
                const day = hours[dayKey as keyof WeeklyHours];
                const label = DAY_ABBR[dayKey]?.[zh ? "zh" : "en"] ?? dayKey;
                const today = dayKey === todayKey;
                return (
                  <div key={dayKey} className={cn("flex gap-2", today && "font-bold")}>
                    <span className={cn("shrink-0 w-8", !today && "text-muted-foreground")}>{label}</span>
                    <span className={cn("tabular-nums", !day && "text-muted-foreground")}>
                      {day ? (day.closed ? t("closed_today") : `${day.open}–${day.close}`) : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {primaryDishes.length > 0 && (
          <div className={infoRow}>
            <Star className={iconCls} strokeWidth={iconStroke} aria-label={t("known_for")} />
            <span className="flex-1">
              {primaryDishes.join(zh ? "、" : ", ")}
              {secondaryDishes.length > 0 && (
                <span className="text-muted-foreground"> ({secondaryDishes.join(zh ? ", " : "、")})</span>
              )}
            </span>
          </div>
        )}
      </div>

      {/* Colour tags */}
      <h2 className="px-8 pt-5 pb-1.5 text-xs uppercase text-muted-foreground">{t("import_color_tags")}</h2>
      <div className="mx-4 rounded-xl bg-card px-4 py-3">
        <ColorPicker restaurantId={restaurant.id} activeTags={restaurant.color_tags ?? []} />
      </div>

      {/* Branches + other links */}
      {(restaurant.google_place_id || otherLinks.length > 0) && (
        <div className="mx-4 mt-4 rounded-xl bg-card overflow-hidden divide-y divide-border">
          {restaurant.google_place_id && (
            <button type="button" onClick={() => setShowBranches(true)} className={cn(infoRow, "w-full text-left items-center")}>
              <Store className={iconCls} strokeWidth={iconStroke} />
              <span className="flex-1">{t("branches_find")}</span>
              <ChevronRight className="w-4 h-4 text-[#C4B396]" strokeWidth={2.4} />
            </button>
          )}
          {otherLinks.map((s) => (
            <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" className={cn(infoRow, "items-center")}>
              <ExternalLink className={iconCls} strokeWidth={iconStroke} />
              <span className="flex-1">{PLATFORM_LABELS[s.platform] ?? s.platform}</span>
            </a>
          ))}
        </div>
      )}

      <Dialog open={showBranches} onOpenChange={setShowBranches}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("branches_find")}</DialogTitle>
          </DialogHeader>
          {showBranches && (
            <BranchSuggestions
              restaurantId={restaurant.id}
              restaurantName={titleName}
              onDone={() => {
                setShowBranches(false);
                void utils.restaurants.list.invalidate();
              }}
              onEmpty={(reason) => {
                if (reason === "error") toast.error(t("branches_error"));
                else toast(t("branches_none"));
                setShowBranches(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("delete_restaurant")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("delete_confirm")}</p>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="glass flex-1 h-11 rounded-full text-base"
            >
              {t("delete_cancel")}
            </button>
            <button
              type="button"
              onClick={() => deleteMutation.mutate({ id })}
              disabled={deleteMutation.isPending}
              className="flex-1 h-11 rounded-full bg-destructive text-white text-base font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {deleteMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              {t("delete_confirm_button")}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {shareOpen && (
        <>
          <div className="fixed inset-0 z-[55]" onClick={() => setShareOpen(false)} aria-hidden="true" />
          <div
            role="menu"
            aria-label={t("action_share")}
            className="glass-sheet fixed left-4 z-[60] w-60 rounded-[20px] overflow-hidden divide-y divide-border"
            style={{ bottom: "calc(0.75rem + 58px + 10px + env(safe-area-inset-bottom, 0px))" }}
          >
            <button type="button" role="menuitem" onClick={() => shareOrCopy(googleMapsUrl)} className="w-full h-12 px-4 flex items-center gap-3 text-base text-left">
              <MapPin className={iconCls} strokeWidth={iconStroke} />
              {t("share_maps_link")}
            </button>
            <button type="button" role="menuitem" onClick={() => shareOrCopy(openriceUrl)} className="w-full h-12 px-4 flex items-center gap-3 text-base text-left">
              <ExternalLink className={iconCls} strokeWidth={iconStroke} />
              {t("share_openrice_link")}
            </button>
          </div>
        </>
      )}

      {backButton}
      <GlassCircleButton
        side="left"
        active={shareOpen}
        aria-label={t("action_share")}
        aria-expanded={shareOpen}
        aria-haspopup="menu"
        onClick={() => setShareOpen((v) => !v)}
      >
        <Share className="w-5 h-5" strokeWidth={2.2} />
      </GlassCircleButton>
    </div>
  );
}
