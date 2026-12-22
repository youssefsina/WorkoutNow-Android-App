// Opening and closing screens, once per tap. A second tap lands while the first screen is still
// sliding in, and would open it twice or close the screen under it as well.
import { router, type Href } from "expo-router";
import { motion } from "@/theme/tokens";

/** Measured with performance.now(), which can't jump like the phone's clock. */
let settled = 0;
let running = false;

/** True while a screen is opening or closing: a tap now belongs to the one before it. */
export const navigating = () => running || performance.now() < settled;

/** Runs a navigation, unless another one is still running or has only just happened. */
export async function once(navigate: () => void | Promise<void>): Promise<void> {
  if (navigating()) return;
  running = true;
  try {
    await navigate();
  } finally {
    running = false;
    settled = performance.now() + motion.screen;
  }
}

/** Opens a screen on top of the current one. */
export const openScreen = (href: Href) => void once(() => router.push(href));

/** Closes the current screen, or goes to `fallback` when it was opened from a link and nothing is under it. */
export const closeScreen = (fallback: Href) => void once(() => (router.canGoBack() ? router.back() : router.replace(fallback)));
