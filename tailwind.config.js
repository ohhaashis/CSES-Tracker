/** @type {import('tailwindcss').Config} */

/** A color backed by an RGB-channel CSS variable (supports Tailwind's /opacity). */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Match `.dark` on <html> itself as well as its descendants. (Plain 'class'
  // compiles to `:is(.dark *)`, which never matches the <html> element.)
  darkMode: ['variant', '&:where(.dark, .dark *)'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      // Semantic colors: defined once in src/index.css for light and dark.
      colors: {
        canvas: token('canvas'), // page background
        surface: token('surface'), // cards, navbar, dialogs
        'surface-2': token('surface-2'), // subtle fills, hovers, active nav
        line: token('line'), // borders, progress tracks, skeletons
        'line-soft': token('line-soft'), // row dividers
        'line-strong': token('line-strong'), // input borders
        fg: token('fg'), // primary text
        'fg-soft': token('fg-soft'), // body / secondary text
        muted: token('muted'), // captions, meta text
        accent: token('accent'), // links, icons, highlighted text
        'accent-solid': token('accent-solid'), // primary button background
        'accent-solid-hover': token('accent-solid-hover'),
        'accent-soft': token('accent-soft'), // tinted backgrounds
      },
    },
  },
  plugins: [],
};
