/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
      },
      colors: {
        surface: "#F8FAFC",
        ink: "#0F172A",
        primary: "#4F46E5",
        accent: "#F97316",
      },
    },
  },
  plugins: [],
};
