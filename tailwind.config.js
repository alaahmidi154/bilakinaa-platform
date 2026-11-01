/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
  extend: {
    colors: {
  ink: {
    DEFAULT: '#0A0A0B',   // neutral matte black, cool/gray undertone
    900: '#0A0A0B',
    800: '#141416',
    700: '#1F1F22',
    600: '#3A3A3E',
    400: '#9C9CA3',       // neutral gray for secondary text
  },
  paper: '#c9c8c8',
  signal: {
    DEFAULT: '#C43B3B',
    600: '#9E2E2E',
    glow: '#4A1D1D',
  },
},
    fontFamily: {
      display: ['"Cairo"', 'sans-serif'],
      body: ['"Almarai"', 'sans-serif'],
    },
    borderRadius: {
  
      none: '0px',
    },
    boxShadow: {
      card: '0 1px 2px rgba(0,0,0,0.06), 0 12px 32px -12px rgba(0,0,0,0.35)',
    },
  },
},
}


