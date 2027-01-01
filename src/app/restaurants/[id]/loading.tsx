import { Skeleton } from "@/components/ui/skeleton";

export default function RestaurantLoading() {
  return (
    <div className="min-h-dvh">
      <div className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden">
        <div className="loading-bar h-full bg-primary" />
      </div>
      <div className="fixed inset-x-0 top-0 z-30 bg-background" style={{ height: "calc(env(safe-area-inset-top, 0px) + 12px)" }} />
      <div style={{ height: "calc(env(safe-area-inset-top, 0px) + 12px)" }} />
      <Skeleton className="h-[340px] rounded-none" />
      <div className="px-4 pt-4 space-y-3">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <div className="grid grid-cols-4 gap-2.5">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  );
}
