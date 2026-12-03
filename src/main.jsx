import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { iniciarAccesibilidad } from './utils/accesibilidad'
import { precargarTodo } from './paginas'

iniciarAccesibilidad()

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
