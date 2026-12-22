import { useEffect, useRef } from "react";
import type { RunPosition } from "@/core/cardioRun";
import { feedback } from "@/features/session/feedback";

/** A longer gap between two looks at the clock means the app was suspended: what it missed stays silent. */
const LIVE_MS = 2000;

/** Sound and vibration: ticks in a block's last 3 seconds, a tone when the block changes and at the end. */
export function useCues(pos: RunPosition, now: number, running: boolean) {
  const seen = useRef<{ index: number; done: boolean; at: number } | null>(null);
  const ticked = useRef("");
  const { index, done, phaseLeftMs, phases } = pos;
  const left = Math.ceil(phaseLeftMs / 1000);

  useEffect(() => {
    if (!running && !done) {
      seen.current = null;
      return;
    }
    const prev = seen.current;
    seen.current = { index, done, at: now };
    if (prev && now - prev.at < LIVE_MS) {
      if (done && !prev.done) feedback.restOver();
      else if (index !== prev.index) feedback.phase();
    }
    const key = `${index}-${left}`;
    if (!done && left <= 3 && left > 0 && phases[index].seconds > 8 && ticked.current !== key) {
      ticked.current = key;
      feedback.tick();
    }
  }, [index, done, left, now, running, phases]);
}
