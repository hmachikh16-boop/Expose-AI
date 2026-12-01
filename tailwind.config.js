/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          25: '#FCFBFF',
          50: '#F5F2FF',
          100: '#EDE8FF',
          200: '#DED3FF',
          300: '#C7B3FE',
          400: '#A988FB',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
          800: '#5B21B6',
          900: '#4C1D95',
          950: '#2E1065',
        },
        canvas: '#F8F7FC',
        ink: '#211C33',
        muted: '#6F6985',
        line: '#E9E5F2',
      },
      fontFamily: {
        sans: ['Manrope', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
        display: ['Manrope', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
        arabic: ['"IBM Plex Sans Arabic"', 'Manrope', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(33, 28, 51, 0.04), 0 8px 24px rgba(76, 29, 149, 0.05)',
        card: '0 2px 6px rgba(33, 28, 51, 0.04), 0 16px 40px rgba(76, 29, 149, 0.07)',
        pop: '0 24px 70px rgba(46, 16, 101, 0.18)',
        innerline: 'inset 0 0 0 1px rgba(233, 229, 242, 0.9)',
      },
      backgroundImage: {
        'hero-glow':
          'radial-gradient(ellipse 60% 50% at 50% -10%, rgba(139,92,246,0.22), transparent 70%)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-800px 0' },
          '100%': { backgroundPosition: '800px 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.5s ease-out both',
        shimmer: 'shimmer 1.6s linear infinite',
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
