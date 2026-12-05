export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        gold: { DEFAULT: '#C9A227', light: '#EBD38A', soft: '#2A2210', dark: '#8F6F0D' },
        night: { DEFAULT: '#0C0A07', soft: '#17130D', deep: '#211B10' },
        panel: { DEFAULT: '#16130E', raised: '#1E1A12' },
        ivory: { DEFAULT: '#F5EFDF', soft: '#D8CFB8', mute: '#A39B86' },
        cream: { DEFAULT: '#0C0A07', deep: '#17130D' },
        rose: { DEFAULT: '#D14A74', soft: '#3A1722' },
      },
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'], serif: ['"Playfair Display"', 'Georgia', 'serif'] },
      boxShadow: { soft: '0 10px 30px -12px rgba(0,0,0,.65)', glow: '0 0 24px -6px rgba(201,162,39,.45)' },
    },
  },
  plugins: [],
};