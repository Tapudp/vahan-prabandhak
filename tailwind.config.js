/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: {
          DEFAULT: '#1a1a1a',
          soft: '#2d2d2d',
          mute: '#6b6b6b',
        },
        paper: {
          DEFAULT: '#faf8f3',
          soft: '#f2ede3',
          sunken: '#ebe5d6',
        },
        accent: {
          // These are overridden at runtime via CSS variables from tenant config
          DEFAULT: 'var(--accent, #1F5F9E)',
          soft: 'var(--accent-soft, #e8f1fa)',
        },
      },
      boxShadow: {
        card: '0 1px 0 rgba(0,0,0,0.04), 0 2px 8px rgba(0,0,0,0.04)',
      },
    },
  },
  plugins: [],
};
