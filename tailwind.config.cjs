/**
 * A theme colour that also works with opacity modifiers such as bg-primary/10.
 * The variables hold hex values, which Tailwind cannot split into channels by itself.
 */
const themed =
  (name) =>
  ({ opacityValue } = {}) =>
    opacityValue === undefined
      ? `var(${name})`
      : `color-mix(in srgb, var(${name}) calc(${opacityValue} * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  darkMode: 'class',
  theme: {
    container: {
      center: true,
      padding: '1rem',
    },
    extend: {
      colors: {
        background: themed('--background'),
        foreground: themed('--foreground'),
        primary: {
          DEFAULT: themed('--primary'),
          foreground: themed('--primary-foreground'),
        },
        secondary: {
          DEFAULT: themed('--secondary'),
          foreground: themed('--secondary-foreground'),
        },
        accent: {
          DEFAULT: themed('--accent'),
          foreground: themed('--accent-foreground'),
        },
        muted: {
          DEFAULT: themed('--muted'),
          foreground: themed('--muted-foreground'),
        },
        card: {
          DEFAULT: themed('--card'),
          foreground: themed('--card-foreground'),
        },
        border: themed('--border'),
        input: themed('--input'),
        ring: themed('--ring'),
        neon: {
          cyan: themed('--neon-cyan'),
          green: themed('--neon-green'),
          magenta: themed('--neon-magenta'),
          amber: themed('--neon-amber'),
          blue: themed('--neon-blue'),
        },
        surface: {
          1: themed('--surface-1'),
          2: themed('--surface-2'),
          3: themed('--surface-3'),
        },
      },
      borderRadius: {
        DEFAULT: 'var(--radius)',
        sm: 'calc(var(--radius) - 2px)',
        md: 'var(--radius)',
        lg: 'calc(var(--radius) + 2px)',
        xl: 'calc(var(--radius) + 4px)',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      fontSize: {
        'metric-hero': ['2.5rem', { lineHeight: '1', fontWeight: '700' }],
        'metric-lg': ['1.875rem', { lineHeight: '1', fontWeight: '700' }],
        'metric-md': ['1.5rem', { lineHeight: '1', fontWeight: '700' }],
      },
      animation: {
        'live-pulse': 'livePulse 2s ease-in-out infinite',
        'rank-up': 'rankUp 0.6s ease-out',
        'rank-down': 'rankDown 0.6s ease-out',
        'metric-flash': 'metricFlash 0.4s ease-out',
        'slide-in': 'slideInFromBottom 0.3s ease-out',
        'fade-in': 'fadeIn 0.25s ease-out',
      },
      boxShadow: {
        'neon-cyan': '0 0 15px rgba(0, 245, 212, 0.4), 0 0 30px rgba(0, 245, 212, 0.15)',
        'neon-green': '0 0 15px rgba(57, 255, 20, 0.4), 0 0 30px rgba(57, 255, 20, 0.15)',
        'neon-magenta': '0 0 15px rgba(255, 45, 120, 0.4), 0 0 30px rgba(255, 45, 120, 0.15)',
        'card-elevated': '0 4px 24px rgba(0, 0, 0, 0.4)',
      },
    },
  },
  plugins: [],
};
