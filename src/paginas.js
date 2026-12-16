// Cargadores de cada página (carga bajo demanda) y precarga de todo al iniciar.
// La pantalla de carga inicial (index.html) espera a que esto termine, así cuando desaparece
// ya están listos todos los módulos, las imágenes y las fuentes y la navegación es inmediata.
import palma from './assets/palma.webp';
import racimo from './assets/racimo.webp';
import fondoHome from './assets/home.jpg';
import logoEstero from './assets/logo-estero.webp';

export const cargadores = {
  home: () => import('./pages/Home'),
  login: () => import('./pages/Login'),
  registro: () => import('./pages/Registro'),
  'reset-password': () => import('./pages/ResetPassword'),
  dashboard: () => import('./pages/Dashboard'),
  equipos: () => import('./pages/Equipos'),
  actas: () => import('./pages/Actas'),
  mantenimientos: () => import('./pages/Mantenimientos'),
  usuarios: () => import('./pages/Usuarios'),
  eliminaciones: () => import('./pages/Eliminaciones'),
  cuenta: () => import('./pages/Cuenta'),
  firmar: () => import('./pages/FirmarActa'),
};

const imagen = (src) =>
  new Promise((resolver) => {
    const img = new Image();
    img.onload = img.onerror = () => resolver();
    img.src = src;
  });

export function precargarTodo() {
  const modulos = Object.values(cargadores).map((cargar) => cargar().catch(() => {}));
  const imagenes = [palma, racimo, fondoHome, logoEstero].map(imagen);
  const fuentes = document.fonts?.ready?.catch(() => {}) ?? Promise.resolve();
  // Tope de 8 s: con internet lento la pantalla de carga no se queda esperando para siempre.
  const tope = new Promise((listo) => setTimeout(listo, 8000));
  return Promise.race([Promise.all([...modulos, ...imagenes, fuentes]), tope]);
}
