/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',  // Enable dark mode via the "dark" class on the root element.
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      gridTemplateColumns: {
        'auto': 'repeat(auto-fill, minmax(200px, 1fr))'
      },
      colors: {
        primary: '#5F6FFF',
        // Nordic-inspired colors
        'nord-bg': '#111827',     // Page background: deep navy, between the sidebar (slate-900) and cards (slate-800)
        'nord-accent': '#88c0d0', // Soft blue accent
        'nord-light': '#e5e9f0'   // Light text for accents
      },
    },
  },
  plugins: [],
}
