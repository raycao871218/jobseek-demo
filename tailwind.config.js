/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#102a4c",
        muted: "#7a8aa0",
        line: "#e2e9f3",
        brand: "#3678ff",
        panel: "#f6f8fc",
        safe: "#eef3f8",
        cloud: "#eef6ff"
      },
      boxShadow: {
        soft: "0 7px 17px rgba(37, 56, 89, 0.06)"
      }
    }
  },
  plugins: []
};

