import { useMemo } from "react";
import { inUnit } from "@/core/weight";
import type { WeightUnit } from "@/core/workoutSession";
import { useNum } from "@/hooks/useLocale";
import { ltr } from "@/i18n/bidi";
import { useSessionStore } from "@/stores/session";

const DECIMAL = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

/** Body weights in the user's unit, always with one decimal so that days can be compared. */
export function useMass() {
  const num = useNum();
  const unit: WeightUnit = useSessionStore((s) => s.unit);
  return useMemo(() => {
    const value = (kg: number) => num(inUnit(kg, unit), DECIMAL);
    return {
      unit,
      /** "81.4" */
      value,
      /** "81.4 kg" */
      mass: (kg: number) => ltr(`${value(kg)} ${unit}`),
      /** "−1.2 kg" */
      change: (kg: number) => {
        const rounded = Math.round(inUnit(kg, unit) * 10) / 10;
        return ltr(`${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${num(Math.abs(rounded), DECIMAL)} ${unit}`);
      },
    };
  }, [num, unit]);
}
