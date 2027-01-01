"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAiEnabled } from "@/client/hooks/useAiEnabled";

// AI Pick is opt-in; without the Settings switch on, send people to Discover.
export function AiPickGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [enabled] = useAiEnabled();

  useEffect(() => {
    let on = false;
    try {
      on = localStorage.getItem("district-ai-enabled") === "true";
    } catch {}
    if (!on) router.replace("/discover");
  }, [router, enabled]);

  return enabled ? <>{children}</> : null;
}
