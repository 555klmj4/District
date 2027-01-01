"use client";
import { useMemo, useCallback, useEffect, useRef, useState } from "react";
import {
  Map,
  AdvancedMarker,
  Pin,
  useMap,
} from "@vis.gl/react-google-maps";
import Supercluster from "supercluster";
import { colorHex } from "@/lib/colors";
import { useTranslation } from "@/lib/i18n";

export interface MapRestaurant {
  id: string;
  name: string;
  lat: string | null;
  lng: string | null;
  cuisine_primary: string | null;
  district: string | null;
  price_level: number | null;
  rating_aggregate: string | null;
  is_open_now?: boolean;
  color_tags?: string[];
}

type GeoPin = MapRestaurant & { latNum: number; lngNum: number };

interface LatLngBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

interface LatLng {
  lat: number;
  lng: number;
}

interface FocusRequest {
  target: LatLng;
  token: number;
}

interface RestaurantMapProps {
  restaurants: MapRestaurant[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  targetBounds: LatLngBounds | null;
  focusRequest?: FocusRequest | null;
  onInteractingChange?: (interacting: boolean) => void;
  // What covers the bottom of the map: a share of its height (the list
  // sheet) or fixed pixels (the bars). Zooms and pans centre on the visible
  // part above it.
  bottomInset?: BottomInset;
}

export type BottomInset = { px: number } | { fraction: number };

function insetPx(map: { getDiv(): HTMLElement }, inset: BottomInset | undefined): number {
  if (!inset) return 0;
  return "px" in inset ? inset.px : Math.round(map.getDiv().clientHeight * inset.fraction);
}

interface PinMarkerProps {
  restaurant: GeoPin;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
}

// Untagged pins and clusters use the app's brown accent, not a tag colour.
const PIN_RED = "#8F5400";
const PIN_RED_DARK = "#6B3F00";
// Tag colours light enough to need a dark glyph for contrast.
const LIGHT_PIN_TAGS = new Set(["yellow"]);

// The selected restaurant: the usual pin, larger, with an accent ring that
// pulses out from its tip. Drawn above every other pin and never clustered.
function SelectedPinMarker({ restaurant: r, onSelect }: { restaurant: GeoPin; onSelect: (id: string | null) => void }) {
  const pinColor = r.color_tags?.[0] ? colorHex(r.color_tags[0]) : PIN_RED;
  return (
    <AdvancedMarker
      position={{ lat: r.latNum, lng: r.lngNum }}
      onClick={() => onSelect(null)}
      zIndex={1000}
      title={r.name}
    >
      <div className="relative flex flex-col items-center">
        <span
          aria-hidden="true"
          className="absolute left-[calc(50%-28px)] -bottom-7 w-14 h-14 rounded-full motion-safe:animate-[pin-pulse_1.6s_ease-out_infinite]"
          style={{ backgroundColor: `${pinColor}55`, boxShadow: `0 0 0 2px ${pinColor}` }}
        />
        <svg width="40" height="52" viewBox="0 0 44 56" aria-hidden="true" className="relative drop-shadow-[0_4px_8px_rgba(43,26,16,0.4)]">
          <path
            d="M22 54c0 0 19-19.6 19-32.5C41 10.3 32.5 2 22 2S3 10.3 3 21.5C3 34.4 22 54 22 54z"
            fill={pinColor}
            stroke="#FFFFFF"
            strokeWidth="3"
          />
          <circle cx="22" cy="21" r="7" fill={r.color_tags?.[0] && LIGHT_PIN_TAGS.has(r.color_tags[0]) ? "#2B1A10" : "#FFFFFF"} />
        </svg>
      </div>
    </AdvancedMarker>
  );
}

function PinMarker({ restaurant: r, isSelected, onSelect, faded }: PinMarkerProps & { faded?: boolean }) {
  const pinColor = r.color_tags?.[0] ? colorHex(r.color_tags[0]) : PIN_RED;
  const pinColorDark = `${pinColor}CC`;
  return (
    <AdvancedMarker
      position={{ lat: r.latNum, lng: r.lngNum }}
      onClick={() => onSelect(isSelected ? null : r.id)}
      zIndex={isSelected ? 10 : 1}
      style={faded ? { opacity: 0.5 } : undefined}
    >
      <Pin
        background={isSelected ? pinColorDark : pinColor}
        borderColor={pinColorDark}
        glyphColor={r.color_tags?.[0] && LIGHT_PIN_TAGS.has(r.color_tags[0]) ? "#2B1A10" : "white"}
        scale={isSelected ? 1.2 : 1}
      />
    </AdvancedMarker>
  );
}

interface ClusterPointProps {
  restaurant: GeoPin;
}

type ClusterPointFeature = Supercluster.PointFeature<ClusterPointProps>;
type ClusterOrPoint = ReturnType<Supercluster<ClusterPointProps>["getClusters"]>[number];

// Cluster radius/maxZoom tuned for a single-city restaurant list — past
// maxZoom every pin renders individually regardless of how close together
// they are on screen.
const CLUSTER_RADIUS_PX = 60;
const CLUSTER_MAX_ZOOM = 16;

function ClusterMarker({ lat, lng, count, onClick }: { lat: number; lng: number; count: number; onClick: () => void }) {
  const { t } = useTranslation();
  const size = count < 10 ? 32 : count < 100 ? 40 : 48;
  const label = `${count} ${count === 1 ? t("restaurants_count_one") : t("restaurants_count_other")}`;
  return (
    <AdvancedMarker position={{ lat, lng }} onClick={onClick} zIndex={5}>
      <div
        role="button"
        tabIndex={0}
        aria-label={label}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
        style={{
          width: size,
          height: size,
          borderRadius: "9999px",
          background: PIN_RED,
          border: `2px solid ${PIN_RED_DARK}`,
          color: "white",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 700,
          fontSize: 13,
        }}
      >
        {count}
      </div>
    </AdvancedMarker>
  );
}

// Clusters pins client-side with supercluster, recomputed on map "idle"
// (after pan/zoom settles) rather than on every frame — matches how
// MapController already treats "idle" as the interaction-settled signal.
function ClusteredMarkers({ pins, selectedId, onSelect }: { pins: GeoPin[]; selectedId: string | null; onSelect: (id: string | null) => void }) {
  const map = useMap();

  const index = useMemo(() => {
    const idx = new Supercluster<ClusterPointProps>({ radius: CLUSTER_RADIUS_PX, maxZoom: CLUSTER_MAX_ZOOM });
    idx.load(
      pins.filter((r) => r.id !== selectedId).map((r): ClusterPointFeature => ({
        type: "Feature",
        properties: { restaurant: r },
        geometry: { type: "Point", coordinates: [r.lngNum, r.latNum] },
      }))
    );
    return idx;
  }, [pins, selectedId]);
  const selectedPin = selectedId ? pins.find((p) => p.id === selectedId) ?? null : null;

  const [clusters, setClusters] = useState<ClusterOrPoint[]>([]);

  const recompute = useCallback(() => {
    if (!map) return;
    const bounds = map.getBounds();
    const zoom = map.getZoom();
    if (!bounds || zoom == null) return;
    const ne = bounds.getNorthEast();
    const sw = bounds.getSouthWest();
    setClusters(index.getClusters([sw.lng(), sw.lat(), ne.lng(), ne.lat()], Math.round(zoom)));
  }, [map, index]);

  useEffect(() => {
    if (!map) return;
    // Initial clustering as soon as the map + pins are ready, then re-cluster
    // whenever pan/zoom settles via the "idle" subscription below.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    recompute();
    const listener = map.addListener("idle", recompute);
    return () => listener.remove();
  }, [map, recompute]);

  return (
    <>
      {clusters.map((feature) => {
        const [lng, lat] = feature.geometry.coordinates;
        if ("cluster" in feature.properties && feature.properties.cluster) {
          const clusterId = feature.properties.cluster_id;
          const count = feature.properties.point_count;
          return (
            <ClusterMarker
              key={`cluster-${clusterId}`}
              lat={lat}
              lng={lng}
              count={count}
              onClick={() => {
                if (!map) return;
                map.setZoom(Math.min(index.getClusterExpansionZoom(clusterId), 20));
                map.panTo({ lat, lng });
              }}
            />
          );
        }
        const { restaurant } = feature.properties;
        return (
          <PinMarker
            key={restaurant.id}
            restaurant={restaurant}
            isSelected={restaurant.id === selectedId}
            faded={selectedId != null}
            onSelect={onSelect}
          />
        );
      })}
      {selectedPin && <SelectedPinMarker restaurant={selectedPin} onSelect={onSelect} />}
    </>
  );
}

// Double-tap-and-drag "one-finger zoom" (classic Apple/Google Maps gesture):
// tap twice quickly in roughly the same spot, then — without lifting the
// finger — drag vertically to zoom continuously (up = in, down = out).
// Not a built-in Google Maps gesture, so it's implemented via raw touch
// listeners on the map's own div, layered on top of its native gestures.
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_SLOP_PX = 30;
const ZOOM_DRAG_SENSITIVITY = 100; // px of vertical drag per zoom level

type GMap = NonNullable<ReturnType<typeof useMap>>;

function useDoubleTapDragZoom(map: GMap | null) {
  useEffect(() => {
    if (!map) return;
    const el = map.getDiv();

    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let dragging = false;
    let dragStartY = 0;
    let dragStartZoom = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) { dragging = false; return; }
      const touch = e.touches[0]!;
      const now = Date.now();
      const dx = touch.clientX - lastTapX;
      const dy = touch.clientY - lastTapY;
      if (now - lastTapTime < DOUBLE_TAP_MS && Math.hypot(dx, dy) < DOUBLE_TAP_SLOP_PX) {
        dragging = true;
        dragStartY = touch.clientY;
        dragStartZoom = map.getZoom() ?? 12;
        lastTapTime = 0;
      } else {
        lastTapTime = now;
        lastTapX = touch.clientX;
        lastTapY = touch.clientY;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!dragging || e.touches.length !== 1) return;
      e.preventDefault();
      const deltaY = dragStartY - e.touches[0]!.clientY;
      map.setZoom(dragStartZoom + deltaY / ZOOM_DRAG_SENSITIVITY);
    };

    const onTouchEnd = () => { dragging = false; };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [map]);
}

function MapController({
  targetBounds,
  focusRequest,
  bottomInset,
}: {
  targetBounds: LatLngBounds | null;
  focusRequest?: FocusRequest | null;
  bottomInset?: BottomInset;
}) {
  const insetRef = useRef(bottomInset);
  useEffect(() => { insetRef.current = bottomInset; }, [bottomInset]);
  const map = useMap();
  useDoubleTapDragZoom(map);

  useEffect(() => {
    if (!map || !targetBounds) return;
    map.fitBounds(targetBounds, { top: 48, left: 48, right: 48, bottom: insetPx(map, insetRef.current) + 48 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, targetBounds, JSON.stringify(bottomInset)]);

  // Gently pan to a restaurant selected from an external list (as opposed to
  // a pin tap, which is already on screen) — keyed by `token` so repeated
  // selections of the same restaurant still re-pan.
  useEffect(() => {
    if (!map || !focusRequest) return;
    // Centre the pin in the visible area above the sheet, zoomed in enough
    // to see the street.
    if ((map.getZoom() ?? 0) < 16) map.setZoom(16);
    map.setCenter(focusRequest.target);
    const inset = insetPx(map, insetRef.current);
    if (inset) map.panBy(0, Math.round(inset / 2));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focusRequest?.token]);

  return null;
}

export function RestaurantMap({ restaurants, selectedId, onSelect, targetBounds, focusRequest, onInteractingChange, bottomInset }: RestaurantMapProps) {
  const pins = useMemo(
    () =>
      restaurants
        .filter((r) => r.lat && r.lng)
        .map((r) => ({ ...r, latNum: parseFloat(r.lat!), lngNum: parseFloat(r.lng!) })),
    [restaurants]
  );

  const defaultBounds = useMemo(() => {
    if (pins.length === 0) return undefined;
    const lats = pins.map((p) => p.latNum);
    const lngs = pins.map((p) => p.lngNum);
    const pad = pins.length === 1 ? 0.008 : 0.003;
    return {
      north: Math.max(...lats) + pad,
      south: Math.min(...lats) - pad,
      east: Math.max(...lngs) + pad,
      west: Math.min(...lngs) - pad,
      padding: 56,
    };
  }, [pins]);

  const handleMapClick = useCallback(() => {
    onSelect(null);
  }, [onSelect]);

  return (
    <Map
      mapId="DEMO_MAP_ID"
      style={{ width: "100%", height: "100%" }}
      defaultBounds={defaultBounds}
      streetViewControl={false}
      mapTypeControl={false}
      fullscreenControl={false}
      zoomControl={false}
      clickableIcons={false}
      gestureHandling="greedy"
      disableDoubleClickZoom={false}
      onClick={handleMapClick}
      onDragstart={() => onInteractingChange?.(true)}
      onIdle={() => onInteractingChange?.(false)}
    >
      <MapController targetBounds={targetBounds} focusRequest={focusRequest} bottomInset={bottomInset} />
      <ClusteredMarkers pins={pins} selectedId={selectedId} onSelect={onSelect} />
    </Map>
  );
}
