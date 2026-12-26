/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: '#FDFCFA',
          100: '#FAF7F2',
          200: '#F3EEE5',
          300: '#E8E0D2',
          400: '#D6CBB8',
        },
        plum: {
          50: '#F9F1F6',
          100: '#F2E0EC',
          200: '#E4C0D8',
          300: '#CD91B8',
          400: '#AE5E92',
          500: '#853971',
          600: '#6B2D5C',
          700: '#56234A',
          800: '#421A39',
          900: '#2E1128',
        },
        ink: {
          50: '#F0F4F8',
          100: '#D9E4EC',
          200: '#B3C8D9',
          300: '#7FA3BE',
          400: '#4E7A9C',
          500: '#2C5675',
          600: '#1C3144',
          700: '#162737',
          800: '#101D2A',
          900: '#0A131C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', '"Times New Roman"', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
