import { defineConfig, loadEnv } from 'vite'
import { buildBase } from './src/lib/apiUrl.js'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: buildBase(mode, loadEnv(mode, process.cwd(), 'VITE_')),
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000', // 여기를 로컬 주소로 변경!
        changeOrigin: true,
        secure: false,
      },
    },
  },
}))