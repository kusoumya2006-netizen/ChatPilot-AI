/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Obsidian & Crimson Editorial Dark Palette
        obsidian: '#0B0B0D',
        graphite: '#151518',
        'graphite-elevated': '#1B1B20',
        'graphite-well': '#101013',
        ivory: '#F4F0EB',
        'muted-grey': '#96939A',
        'dim-grey': '#6B6870',
        hairline: '#232329',
        'hairline-strong': '#33333C',

        // Surface aliases
        surface: '#0B0B0D',
        'surface-dim': '#08080A',
        'surface-bright': '#1B1B20',
        'surface-container-lowest': '#0B0B0D',
        'surface-container-low': '#101013',
        'surface-container': '#151518',
        'surface-container-high': '#1B1B20',
        'surface-container-highest': '#232329',
        'on-surface': '#F4F0EB',
        'on-surface-variant': '#96939A',
        outline: '#6B6870',
        'outline-variant': '#232329',

        // Crimson (Primary CTA, Active Nav, Overdue / High Priority)
        crimson: {
          DEFAULT: '#C51F3A',
          hover: '#D62845',
          deep: '#5C111F',
          tint: 'rgba(197, 31, 58, 0.14)',
          border: 'rgba(197, 31, 58, 0.35)',
          text: '#F28B9B',
        },
        // Restrained Sage (Completed, Approved, Online, Low Priority)
        sage: {
          DEFAULT: '#6E9A74',
          btn: '#263024',
          'btn-hover': '#313E2E',
          tint: 'rgba(110, 154, 116, 0.14)',
          border: 'rgba(110, 154, 116, 0.32)',
          text: '#9BC49E',
        },
        // Restrained Amber (Upcoming, Medium Priority, Pending Review)
        ambered: {
          DEFAULT: '#D4983D',
          tint: 'rgba(212, 152, 61, 0.14)',
          border: 'rgba(212, 152, 61, 0.32)',
          text: '#DFAC5C',
        },

        primary: '#C51F3A',
        'on-primary': '#F4F0EB',
        secondary: '#151518',
        'on-secondary': '#F4F0EB',
        error: '#C51F3A',
        brand: {
          50: 'rgba(197, 31, 58, 0.14)',
          500: '#C51F3A',
          600: '#D62845',
          700: '#8F162A',
        },
      },
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: ['Geist', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'Monaco', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        lg: '0.625rem',
        xl: '0.875rem',
        '2xl': '1rem',
        card: '1rem',
        btn: '0.625rem',
        full: '9999px',
      },
    },
  },
  plugins: [],
};
