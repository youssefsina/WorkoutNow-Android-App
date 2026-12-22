import { useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { dayId, parseDayId } from "@/core/dates";

/** Today's local date. Changes at midnight, and when the app comes back on another day or in another time zone. */
export function useToday(): Date {
  const [id, setId] = useState(() => dayId());
  useEffect(() => {
    const check = () => setId(dayId());
    const timer = setInterval(check, 30_000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return useMemo(() => parseDayId(id)!, [id]);
}
