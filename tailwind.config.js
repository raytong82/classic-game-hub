/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Noto Sans TC"',
          '"PingFang TC"',
          '"Microsoft JhengHei"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
      },
      colors: {
        hall: {
          sky: '#0ea5e9',
          cobalt: '#0369a1',
          navy: '#0c4a6e',
          gold: '#f59e0b',
          cream: '#f0f7ff',
        },
      },
    },
  },
  plugins: [],
};
