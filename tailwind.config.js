/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./SALES Feedbacks/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Poppins', 'sans-serif'],
      },
      // Smile Genius Go (clinician mobile app) — themed via CSS variables in
      // src/styles/go.css so one class works in both light and dark.
      colors: {
        go: Object.fromEntries(
          ['bg', 'surface', 'raised', 'line', 'ink', 'ink2', 'muted', 'faint',
           'brand', 'brand-ink', 'brand-soft', 'lav', 'violet', 'violet-soft',
           'ok', 'ok-soft', 'warn', 'warn-soft', 'bad', 'bad-soft',
           'teal', 'teal-soft', 'pink', 'pink-soft']
            .map(k => [k, `rgb(var(--go-${k}) / <alpha-value>)`]),
        ),
      },
    },
  },
  plugins: [
    // `wide:` follows the width of the nearest container, not the window. The Lab Link form
    // uses it, so it lays itself out for a narrow web page column and the phone preview.
    ({ addVariant }) => addVariant('wide', '@container (min-width: 560px)'),
  ],
}
