import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset URLs: the build works under any path, GitHub Pages included.
  base: './',
  plugins: [react()],
})
