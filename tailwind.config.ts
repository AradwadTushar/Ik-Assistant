import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        vellum: {
          50: '#FCF9F2',
          100: '#F8F2E6',
          200: '#EDE3CF',
          300: '#E2D4B7',
          400: '#D2BE98',
        },
        ink: {
          900: '#1D1812',
          700: '#3B3126',
          500: '#5C4E3E',
          400: '#786854',
        },
        bronze: {
          300: '#D8BA79',
          400: '#BA9146',
          500: '#9E7328',
          600: '#7D5718',
          700: '#5E4010',
        },
        element: {
          water: '#2665A6',
          fire: '#B84435',
          earth: '#A6701D',
          lightning: '#1D7F7A',
          wind: '#2E7D52',
          holy: '#B88A1E',
          shadow: '#6D4596',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        parchment: '0 2px 12px rgba(58, 44, 22, 0.06), 0 1px 2px rgba(58, 44, 22, 0.04)',
        card: '0 6px 24px rgba(45, 34, 18, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
