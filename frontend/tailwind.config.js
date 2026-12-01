/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'sans-serif'],
      },
      colors: {
        obsidian: 'rgb(var(--color-obsidian) / <alpha-value>)',
        card: 'rgb(var(--color-card) / <alpha-value>)',
        cardHover: 'rgb(var(--color-card-hover) / <alpha-value>)',
        indigoBrand: '#4F46E5',
        cyanBrand: 'rgb(var(--color-cyan-brand) / <alpha-value>)',
      },
      boxShadow: {
        'cyan-glow': '0 0 25px rgba(6, 182, 212, 0.25)',
        'indigo-glow': '0 0 35px rgba(79, 70, 229, 0.28)',
      },
    },
  },
  plugins: [],
};
