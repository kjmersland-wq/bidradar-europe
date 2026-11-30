// Colours come from CSS variable tokens (src/styles/tokens.css); no separate palette here.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: ["class", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)", surface: "var(--surface)", text: "var(--text)", muted: "var(--muted)",
        border: "var(--border)", brand: "var(--brand)", "on-brand": "var(--on-brand)",
        accent: "var(--accent)", gold: "var(--gold)", navy: "var(--navy)",
      },
      fontFamily: { sans: ["Inter Variable", "system-ui", "sans-serif"] },
    },
  },
};
