import { useEffect, useState } from 'react';

// Tiempo (ms) hasta que el racimo toca el suelo.
export const DURACION_CAIDA = 1500;

// Movimiento reducido: por la opción del sistema o por la del menú de accesibilidad.
export const reducirMovimiento = () =>
  typeof window !== 'undefined' &&
  (document.documentElement.dataset.movimiento === 'reducido' ||
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// Para las páginas con formulario visible desde el primer momento (Registro, Recuperar acceso):
// el racimo cae solo, sin bloquear el formulario. Con movimiento reducido ya está en el suelo.
// Si la pantalla de carga inicial todavía está tapando la página, espera a que se vaya para
// que la caída se vea completa.
const hayPantallaDeCarga = () => typeof document !== 'undefined' && !!document.getElementById('preloader');

export function useRacimoAutomatico() {
  const [estado, setEstado] = useState(() => {
    if (reducirMovimiento()) return 'revelado';
    return hayPantallaDeCarga() ? 'colgado' : 'cayendo';
  });

  useEffect(() => {
    if (estado !== 'colgado') return undefined;
    const t = setInterval(() => {
      if (!hayPantallaDeCarga()) setEstado('cayendo');
    }, 100);
    return () => clearInterval(t);
  }, [estado]);

  useEffect(() => {
    if (estado !== 'cayendo') return undefined;
    const t = setTimeout(() => setEstado('revelado'), DURACION_CAIDA);
    return () => clearTimeout(t);
  }, [estado]);

  return estado;
}
