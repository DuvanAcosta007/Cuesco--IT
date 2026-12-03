import { useEffect, useRef, useState } from 'react';
import { reducirMovimiento } from './useRacimo';

// Devuelve [ref, visible]: visible pasa a true la primera vez que el elemento entra en pantalla
// y ya no vuelve a false (la animación ocurre una sola vez). Sin IntersectionObserver o con
// movimiento reducido arranca visible, para no esconder contenido.
export function useVisible({ umbral = 0.15, margen = '0px 0px -8% 0px' } = {}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => reducirMovimiento() || typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (visible || !ref.current) return undefined;
    const obs = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: umbral, rootMargin: margen },
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [visible, umbral, margen]);

  return [ref, visible];
}
