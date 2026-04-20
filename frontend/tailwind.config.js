/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        gray: {
          950: '#0a0a0f',
          900: '#111118',
          800: '#1a1a26',
          700: '#252535',
          600: '#3a3a52',
          500: '#6b6b8a',
          400: '#9898b8',
          300: '#c5c5d8',
          200: '#dddde8',
          100: '#f0f0f5',
        },
      },
      boxShadow: {
        'glow-violet': '0 0 30px rgba(139, 92, 246, 0.15)',
        'glow-blue':   '0 0 30px rgba(59, 130, 246, 0.15)',
      },
    },
  },
  plugins: [],
};
