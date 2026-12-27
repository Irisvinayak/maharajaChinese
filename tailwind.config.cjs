/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}", "./context/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: { black: "#0a0a0a", gold: "#d4a017", red: "#b30d06", orange: "#f59e0b", ink: "#141414", panel: "#1a1a1a" },
      },
      fontFamily: {
        sans: ["var(--font-poppins)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "gold-gradient": "linear-gradient(135deg, #f7d774 0%, #d4a017 45%, #a87a0a 100%)",
        "red-gradient": "linear-gradient(135deg, #e0301e 0%, #b30d06 60%, #7d0904 100%)",
        "dark-radial": "radial-gradient(ellipse at top, rgba(212,160,23,0.14), transparent 60%)",
        // Chinese window-lattice pattern (gold lines), tiled
        lattice:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='none' stroke='%23d4a017' stroke-width='1'%3E%3Cpath d='M0 28h14v-14h28v14h14M28 0v14M28 42v14M0 28v28M56 0v28M14 42h28v-14'/%3E%3Ccircle cx='28' cy='28' r='4'/%3E%3C/g%3E%3C/svg%3E\")",
        vignette: "radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.75) 100%)",
      },
      boxShadow: {
        gold: "0 0 0 1px rgba(212,160,23,0.35), 0 8px 30px -8px rgba(212,160,23,0.35)",
        glow: "0 0 24px rgba(245,158,11,0.45)",
        card: "0 10px 30px -12px rgba(0,0,0,0.8)",
      },
      keyframes: {
        shimmer: { "0%": { backgroundPosition: "-400px 0" }, "100%": { backgroundPosition: "400px 0" } },
        float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-10px)" } },
        shine: { "0%": { transform: "translateX(-120%) skewX(-20deg)" }, "60%,100%": { transform: "translateX(220%) skewX(-20deg)" } },
        steam: {
          "0%": { transform: "translateY(0) scaleX(1)", opacity: "0" },
          "20%": { opacity: "0.7" },
          "100%": { transform: "translateY(-40px) scaleX(1.6)", opacity: "0" },
        },
        "pulse-soft": { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.75" } },
        shake: { "0%,100%": { transform: "translateX(0)" }, "20%,60%": { transform: "translateX(-8px)" }, "40%,80%": { transform: "translateX(8px)" } },
        marquee: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        "glow-ring": { "0%": { boxShadow: "0 0 0 0 rgba(245,158,11,0.6)" }, "100%": { boxShadow: "0 0 0 14px rgba(245,158,11,0)" } },
        // slow drifting colour glows for the page background
        blob: {
          "0%": { transform: "translate(0, 0) scale(1)" },
          "33%": { transform: "translate(6vw, -5vh) scale(1.12)" },
          "66%": { transform: "translate(-5vw, 6vh) scale(0.92)" },
          "100%": { transform: "translate(0, 0) scale(1)" },
        },
        // embers rising from the bottom of the screen
        ember: {
          "0%": { transform: "translateY(0) translateX(0)", opacity: "0" },
          "10%": { opacity: "0.9" },
          "50%": { transform: "translateY(-50vh) translateX(12px)" },
          "100%": { transform: "translateY(-105vh) translateX(-10px)", opacity: "0" },
        },
        "pan-slow": { "0%": { backgroundPosition: "0 0" }, "100%": { backgroundPosition: "56px 56px" } },
      },
      animation: {
        shimmer: "shimmer 1.4s linear infinite",
        float: "float 4s ease-in-out infinite",
        shine: "shine 3.2s ease-in-out infinite",
        steam: "steam 2.6s ease-out infinite",
        "pulse-soft": "pulse-soft 2.2s ease-in-out infinite",
        shake: "shake 0.45s ease-in-out",
        marquee: "marquee 28s linear infinite",
        "glow-ring": "glow-ring 1.6s ease-out infinite",
        blob: "blob 22s ease-in-out infinite",
        ember: "ember 12s linear infinite",
        "pan-slow": "pan-slow 18s linear infinite",
      },
    },
  },
  plugins: [],
};
