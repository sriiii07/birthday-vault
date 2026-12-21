/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF6F0', parchment: '#F7F1E8', blush: '#F4C2C2', butter: '#FBE7A1',
        sage: '#C5D8C1', lavender: '#D5C8E8', terracotta: '#D98A6C', ink: '#3E322C',
      },
      fontFamily: { hand: ['Caveat', 'cursive'], sans: ['Quicksand', 'system-ui', 'sans-serif'] },
      boxShadow: {
        paper: '0 1px 2px rgba(62,50,44,.10), 0 8px 20px -8px rgba(62,50,44,.22)',
        lift: '0 4px 8px rgba(62,50,44,.10), 0 18px 32px -12px rgba(62,50,44,.30)',
      },
    },
  },
  plugins: [],
}
