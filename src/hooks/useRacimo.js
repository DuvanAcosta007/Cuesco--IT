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
export function useRacimoAutomatico() {
  const [estado, setEstado] = useState(() => (reducirMovimiento() ? 'revelado' : 'cayendo'));

  useEffect(() => {
    if (estado !== 'cayendo') return undefined;
    const t = setTimeout(() => setEstado('revelado'), DURACION_CAIDA);
    return () => clearTimeout(t);
  }, [estado]);

  return estado;
}
