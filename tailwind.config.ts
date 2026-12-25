import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        display: [
          "var(--font-plus-jakarta)",
          "Plus Jakarta Sans",
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "#0284C7",
          solid: "#006398",
          container: "#E7F2FF",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#0D9488",
          solid: "#006A61",
          container: "#B3FFF3",
          foreground: "#FFFFFF",
        },
        coastal: {
          ocean: "#0284C7",
          "ocean-dark": "#006398",
          "ocean-light": "#E7F2FF",
          teal: "#0D9488",
          "teal-dark": "#006A61",
          "teal-light": "#B3FFF3",
          emerald: "#10B981",
          "emerald-dark": "#006C49",
          "emerald-light": "#BEFFDB",
          amber: "#F59E0B",
          "amber-dark": "#855300",
          "amber-light": "#FFEEDE",
          coral: "#EF4444",
          "coral-dark": "#B91A24",
          "coral-light": "#FFEDEB",
          canvas: "#F8FAFC",
          surface: "#FFFFFF",
          border: "#E2E8F0",
          ink: "#0F172A",
          muted: "#475569",
        },
        destructive: {
          DEFAULT: "#EF4444",
          foreground: "#FFFFFF",
        },
        muted: {
          DEFAULT: "#F1F5F9",
          foreground: "#475569",
        },
        accent: {
          DEFAULT: "#E7F2FF",
          foreground: "#001D31",
        },
        popover: {
          DEFAULT: "#FFFFFF",
          foreground: "#0F172A",
        },
        card: {
          DEFAULT: "#FFFFFF",
          foreground: "#0F172A",
        },
      },
      borderRadius: {
        xl: "20px",
        lg: "16px",
        md: "12px",
        DEFAULT: "8px",
        sm: "6px",
      },
      boxShadow: {
        card: "0 1px 3px rgba(15, 23, 42, 0.05)",
        "card-hover": "0 4px 12px rgba(15, 23, 42, 0.08)",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
