/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        amber: {
          50: "#fff7f2",
          100: "#ffede3",
          200: "#fdd9c8",
          300: "#f6b99f",
          400: "#ee9878",
          500: "#df7757",
          600: "#c95d41",
          700: "#a84935",
          800: "#893d32",
          900: "#71372f",
          950: "#3d1a17",
        },
      },
    },
  },
  plugins: [],
};
