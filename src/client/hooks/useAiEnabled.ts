"use client";
import { useCallback, useSyncExternalStore } from "react";

const KEY = "district-ai-enabled";
const EVENT = "district-ai-enabled-change";

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "true";
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// AI Pick is off until the user turns it on in Settings; kept on the device
// like the language choice.
export function useAiEnabled(): [boolean, (on: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, read, () => false);
  const setEnabled = useCallback((on: boolean) => {
    try {
      localStorage.setItem(KEY, String(on));
    } catch {
      // Storage unavailable (private mode): the switch just won't persist.
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [enabled, setEnabled];
}
