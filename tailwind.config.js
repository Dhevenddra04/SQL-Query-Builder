/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./renderer.js",
    "./*.html",
    "./*.js"
  ],
  theme: {
    extend: {
      backdropBlur: {
        xs: '2px',
      }
    }
  },
  plugins: [],
}