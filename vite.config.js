import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const conServidor = Boolean(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL?.trim())

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    // Con servidor real, el modo demostración (datos y usuario de ejemplo guardados en el navegador) no se incluye
    // en el código publicado: así no hay contraseñas ni datos de ejemplo que se puedan ver al inspeccionar la página.
    resolve: {
      alias: conServidor
        ? [{ find: /^\.\/(dataLocal|authLocal)$/, replacement: fileURLToPath(new URL('./src/services/sinDemo.js', import.meta.url)) }]
        : [],
    },
    build: { sourcemap: false }, // nunca se publica el código fuente original
  }
})
