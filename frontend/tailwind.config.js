/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        hextech: {
          bg: '#091428',
          surface: '#0A1428',
          card: '#0F1B2E',
          elevated: '#14253D',
          border: '#1E3554',
          gold: '#C8AA6E',
          goldLight: '#F0E6D2',
          goldDark: '#785A28',
          cyan: '#0AC8B9',
          cyanDark: '#0397AB',
          danger: '#E84057',
          success: '#2ECC71',
          warn: '#F39C12',
        },
      },
    },
  },
  plugins: [],
};
