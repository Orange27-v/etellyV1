/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./wwwroot/**/*.html",
    "./wwwroot/**/*.js"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif"
        ]
      },
      colors: {
        background: "#1e1e1e",
        panel: "#252526",
        surface: "#2d2d30",
        border: "#2a2a2a",
        input: "#2b2b2e",
        accent: "#37373d",
        foreground: "#d4d4d4",
        muted: "#9e9e9e",
        success: "#4ec9b0",
        warning: "#d7ba7d",
        destructive: "#f14c4c",
        vscode: "#007fd4"
      },
      borderRadius: {
        DEFAULT: "8px",
        sm: "6px",
        md: "8px",
        lg: "8px",
        xl: "8px"
      }
    }
  },
  corePlugins: {
    preflight: false
  },
  plugins: []
};
