"use client";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { RatingBadge } from "@/components/restaurant/RatingBadge";
import { StatusIndicator } from "@/components/restaurant/StatusIndicator";
import { FeedbackButtons } from "./FeedbackButtons";
import { colorHex } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { bilingualName } from "@/lib/restaurant-name";
import type { ScoredCandidate } from "@/shared/types/recommendation";
import type { Restaurant } from "@/shared/types/restaurant";

interface RecommendationCardProps {
  candidate: ScoredCandidate;
  historyId: string;
  rank: number;
  className?: string;
}

export function RecommendationCard({
  candidate,
  historyId,
  rank,
  className,
}: RecommendationCardProps) {
  const { t } = useTranslation();
  const r = candidate.restaurant as unknown as Restaurant;
  const breakdown = candidate.score_breakdown;

  const mapsHref = r.google_place_id
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name)}&query_place_id=${r.google_place_id}`
    : r.lat && r.lng
      ? `https://www.google.com/maps/search/?api=1&query=${parseFloat(r.lat)},${parseFloat(r.lng)}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.name)}`;

  return (
    <div className={cn("bg-card rounded-xl overflow-hidden", className)}>
      <Link href={`/restaurants/${r.id}`} className="flex items-start gap-3 px-4 pt-3.5 pb-2">
        <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground text-[13px] font-bold flex items-center justify-center shrink-0 mt-0.5">
          {rank}
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2">
            <span className="truncate text-[17px] font-semibold">{bilingualName(r.name, r.name_zh)}</span>
            {(r.color_tags ?? []).length > 0 && (
              <span className="ml-auto flex gap-[5px] shrink-0">
                {(r.color_tags ?? []).slice(0, 4).map((c) => (
                  <span key={c} className="w-3 h-3 rounded-full" style={{ backgroundColor: colorHex(c) }} />
                ))}
              </span>
            )}
          </span>
          <span className="block truncate text-[15px] text-muted-foreground">
            {[
              r.cuisine_primary,
              r.district,
              r.distance_km != null
                ? r.distance_km < 1
                  ? `${Math.round(r.distance_km * 1000)}m`
                  : `${r.distance_km.toFixed(1)}km`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span className="mt-1 flex items-center gap-3">
            <RatingBadge aggregate={r.rating_aggregate} compact />
            <StatusIndicator hours={r.hours} isOpenNow={r.is_open_now} />
            <span className="ml-auto text-[13px] font-semibold text-primary">{(candidate.score * 100).toFixed(0)}%</span>
          </span>
          <span className="mt-1 flex gap-3 text-[12px] text-muted-foreground">
            <span>Taste {Math.round(breakdown.affinity * 100)}%</span>
            {breakdown.distance < 0.99 && <span>Distance {Math.round(breakdown.distance * 100)}%</span>}
            <span>Rating {Math.round(breakdown.rating * 100)}%</span>
          </span>
        </span>
      </Link>
      <div className="flex items-center gap-2 border-t border-border px-3 py-2">
        <a
          href={mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("action_maps")}
          className="w-9 h-9 rounded-full bg-accent text-primary flex items-center justify-center"
        >
          <MapPin className="w-[18px] h-[18px]" strokeWidth={1.9} />
        </a>
        <FeedbackButtons historyId={historyId} restaurantId={r.id} className="ml-auto" />
      </div>
    </div>
  );
}
