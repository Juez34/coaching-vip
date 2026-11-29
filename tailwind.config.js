/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
 /tmp/cvip-release/tailwind.config.js
        slate: {
          50: "#f7f6f4",
          100: "#ebe8e4",
          200: "#d5d0ca",
          300: "#b8b1a8",
          400: "#968d84",
          500: "#776e66",
          600: "#5f564f",
          700: "#49423d",
          800: "#34302d",
          850: "#2b2826",
          900: "#211f1e",
          950: "#171615",
        },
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
