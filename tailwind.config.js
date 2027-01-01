/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          50: '#f7f8fb', 100: '#eef1f7', 200: '#dfe3eb', 300: '#c7cddb',
          400: '#858fa4', 500: '#606c83', 600: '#48556c', 700: '#33415c',
          800: '#25334c', 900: '#13213c', 950: '#0b1428',
        },
        financial: {
          paid: '#10b981',
          pending: '#f59e0b',
          overdue: '#f43f5e',
          waived: '#64748b',
        }
      },
      fontWeight: { black: '700', extrabold: '650' },
      borderRadius: {
        xl: '0.55rem', '2xl': '0.75rem',
        '3xl': '1rem',
      },
      fontFamily: {
        sans: ['DM Sans Variable', 'system-ui', 'sans-serif'],
        mono: ['Geist Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
