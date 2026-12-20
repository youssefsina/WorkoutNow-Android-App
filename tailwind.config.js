/** @type {import('tailwindcss').Config} */
const { dark } = require("./src/theme/palette.json");

const colors = Object.fromEntries(
  Object.entries(dark)
    .filter(([k]) => !k.startsWith("$"))
    .map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), v])
);

module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors,
      borderRadius: { "4xl": "32px" },
      fontSize: {
        eyebrow: ["11px", { lineHeight: "14px", letterSpacing: "1.2px" }],
      },
    },
  },
  plugins: [],
};
