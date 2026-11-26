export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        gold: { DEFAULT: '#C9A227', light: '#E9D58B', soft: '#F6EDC8', dark: '#8F6F0D' },
        ink: { DEFAULT: '#1E1B16', soft: '#3A352C', mute: '#7A7466' },
        cream: { DEFAULT: '#F8F5F0', deep: '#EFE9DD' },
        rose: { DEFAULT: '#B8325A', soft: '#F8E3EA' },
      },
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'], serif: ['"Playfair Display"', 'Georgia', 'serif'] },
      boxShadow: { soft: '0 8px 30px -12px rgba(30,27,22,.25)' },
    },
  },
  plugins: [],
};
