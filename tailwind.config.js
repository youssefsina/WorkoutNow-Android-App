/** @type {import('tailwindcss').Config} */
const { dark } = require("./src/theme/palette.json");

// Colour classes read the CSS variables set by src/theme/ThemeProvider.tsx, so they follow the theme.
const colors = Object.fromEntries(
  Object.entries(dark).map(([token, hex]) => {
    const name = token.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    // Tokens with their own opacity (#RRGGBBAA) are used as they are.
    return [name, hex.length > 7 ? `var(--${name})` : `rgb(var(--${name}) / <alpha-value>)`];
  })
);

module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: { extend: { colors } },
  plugins: [],
};
