/** Keeps ranges and measurements ("114–133", "5.4 km/h") left to right inside Arabic text. */
export const ltr = (s: string) => `\u2066${s}\u2069`;
