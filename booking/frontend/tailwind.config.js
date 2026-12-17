/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      gridTemplateColumns:{
        'auto':'repeat(auto-fill, minmax(200px, 1fr))'
      },
      colors: {
        medical: {
          dark: '#1A1F2E',
          navy: '#2A3142',
          blue: '#5B7ABA',
          'light-blue': '#8BA3D6',
          green: '#9BB89C',
          text: '#E6EAF2',
          muted: '#8896AB',
          // Dashboard palette: use these names instead of raw hex codes
          base: '#1B1E2B',            // page background behind dashboard panels
          deep: '#1F2332',            // inset panels, inputs, cards inside cards
          surface: '#2E3440',         // main cards and panels
          'surface-hover': '#363D4B',
          line: '#404859',            // borders and dividers
          subtle: '#8792AB',          // secondary text
          'blue-hover': '#4A699E',    // hover state for medical-blue
          'blue-soft': '#7B93C8',
          disabled: '#4A5568',
        }
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
      fontFamily: {
        sans: ['Outfit', 'sans-serif'],
      }
    },
  },
  plugins: [],
}