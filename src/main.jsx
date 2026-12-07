import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './index.css'
import App from './App.jsx'
import { iniciarAccesibilidad } from './utils/accesibilidad'
import { precargarTodo } from './paginas'
import { MODO_API } from './services/api'
import { restaurarSesion } from './services/auth'
import { sesion } from './utils/store'

iniciarAccesibilidad()

// Con backend, si la pestaña conserva un token válido se recupera la sesión y los datos antes de dibujar la app;
// si no, se limpia cualquier sesión vieja para que no se vea el panel sin datos.
async function arrancar() {
  if (MODO_API && !location.hash.startsWith('#/firmar/')) {
    const usuario = await restaurarSesion().catch(() => null);
    if (usuario) sesion.set(usuario);
    else sesion.clear();
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

  // Avisa a la pantalla de carga (index.html) cuando todo está listo para quitarla.
  precargarTodo().finally(() => {
    window.__appLista = true;
    window.dispatchEvent(new Event('app-lista'));
  });
}

arrancar();
