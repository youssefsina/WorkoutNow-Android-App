/** Keeps ranges and measurements ("114–133", "5.4 km/h") left to right inside Arabic text. */
export const ltr = (s: string) => `\u2066${s}\u2069`;

/**
 * Keeps a name of unknown script, such as a workout's saved title, from setting the direction of
 * the sentence around it: Android takes a line's direction from its first letter.
 */
export const isolate = (s: string) => `\u2068${s}\u2069`;
