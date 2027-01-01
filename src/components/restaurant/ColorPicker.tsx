"use client";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { trpc } from "@/client/trpc";
import { TAG_COLORS, sortColorTags } from "@/lib/colors";
import type { TagColor } from "@/lib/colors";
import { setColorTagOverride } from "@/lib/colorTagOverride";
import { cn } from "@/lib/utils";

interface ColorPickerProps {
  restaurantId: string;
  activeTags: string[];
  className?: string;
}

export function ColorPicker({ restaurantId, activeTags, className }: ColorPickerProps) {
  const [optimisticTags, setOptimisticTags] = useState<string[]>(activeTags);

  useEffect(() => {
    setOptimisticTags(activeTags);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(activeTags)]);

  const utils = trpc.useUtils();

  const toggle = trpc.colorTags.toggle.useMutation({
    onMutate: ({ color }) => {
      const newTags = sortColorTags(
        optimisticTags.includes(color)
          ? optimisticTags.filter((c) => c !== color)
          : [...optimisticTags, color]
      );
      setOptimisticTags(newTags);
      setColorTagOverride(restaurantId, newTags);
    },
    onError: (err) => {
      setOptimisticTags(activeTags);
      setColorTagOverride(restaurantId, activeTags);
      toast.error(err.message ?? "Failed to update color tag");
    },
    onSuccess: () => {
      void utils.restaurants.list.invalidate();
      void utils.restaurants.getById.invalidate({ id: restaurantId });
    },
  });

  return (
    <div className={cn("flex items-center justify-between", className)}>
      {TAG_COLORS.map((color) => {
        const active = optimisticTags.includes(color.id);
        return (
          <button
            key={color.id}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggle.mutate({ restaurant_id: restaurantId, color: color.id as TagColor });
            }}
            className="w-8 h-8 rounded-full flex items-center justify-center touch-manipulation shrink-0"
            style={{
              backgroundColor: color.hex,
              boxShadow: active ? `0 0 0 2px var(--card), 0 0 0 4px ${color.hex}` : undefined,
            }}
            aria-label={color.id}
            aria-pressed={active}
          >
            {active && <Check className="w-4 h-4 text-white" strokeWidth={3.5} />}
          </button>
        );
      })}
    </div>
  );
}
