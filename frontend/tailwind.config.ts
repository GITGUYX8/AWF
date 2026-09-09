import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        base: '#0B0D12',
        panel: '#13161D',
        raised: '#1A1E27',
        canvas: '#1A1D23',
        edge: '#262C38',
        edgebright: '#2A2F3A',
        ink: {
          primary: '#E9ECF3',
          secondary: '#9AA3B5',
          tertiary: '#636C80',
        },
        brand: {
          DEFAULT: '#EA4B71',
          hover: '#D63D63',
          muted: 'rgba(234,75,113,0.12)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px rgba(0,0,0,0.4), 0 8px 24px -12px rgba(0,0,0,0.5)',
        node: '0 4px 16px rgba(0,0,0,0.45), 0 1px 3px rgba(0,0,0,0.4)',
        pop: '0 12px 40px -8px rgba(0,0,0,0.6)',
      },
      borderRadius: {
        xl2: '14px',
      },
      keyframes: {
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
      },
      animation: {
        'pulse-soft': 'pulse-soft 1.6s ease-in-out infinite',
        shimmer: 'shimmer 1.4s linear infinite',
      },
    },
  },
  plugins: [],
}

export default config
