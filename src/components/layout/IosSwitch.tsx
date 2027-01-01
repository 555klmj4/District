"use client";
import { cn } from "@/lib/utils";

interface IosSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function IosSwitch({ checked, onChange, label, disabled }: IosSwitchProps) {
  return (
    <span className="relative inline-flex w-[51px] h-[31px] shrink-0">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 m-0 opacity-0 cursor-pointer disabled:cursor-default"
      />
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2",
          checked ? "bg-[#34A853]" : "bg-[#E3D8C2]",
          disabled && "opacity-50"
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-[2px] w-[27px] h-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] motion-safe:transition-[left] motion-safe:duration-150",
          checked ? "left-[22px]" : "left-[2px]"
        )}
      />
    </span>
  );
}
