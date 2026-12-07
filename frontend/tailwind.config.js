/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#060914",
        panel: "#0d1222",
        electric: "#4f7cff",
        violet: "#8b5cf6",
        mint: "#5eead4",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui"],
        display: ["Manrope", "Inter", "sans-serif"],
      },
      boxShadow: { glow: "0 0 60px rgba(79,124,255,.22)" },
    },
  },
  plugins: [],
};
