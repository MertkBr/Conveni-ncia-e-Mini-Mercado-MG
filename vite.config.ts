import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// No GitHub Pages o site fica em https://usuario.github.io/nome-do-repo/
// Por isso o "base" precisa ser "./" (relativo) para os arquivos carregarem
// tanto no Pages quanto dentro do APK/EXE gerados a partir do link.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
  },
})
