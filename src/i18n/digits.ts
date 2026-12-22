/** Arabic keyboards type ٨١٫٥. The app stores and shows Western digits, so what is typed becomes 81.5. */
export const westernDigits = (s: string) =>
  s
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/\u066b/g, ".");
