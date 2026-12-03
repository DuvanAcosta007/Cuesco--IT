import { useEffect, useState } from 'react';
import { useVisible } from '../../hooks/useVisible';
import { reducirMovimiento } from '../../hooks/useRacimo';

// Número que sube de 0 hasta su valor cuando se ve en pantalla.
export default function Contador({ valor, duracion = 2000 }) {
  const [ref, visible] = useVisible({ umbral: 0.4 });
  const [mostrado, setMostrado] = useState(() => (reducirMovimiento() ? valor : 0));

  useEffect(() => {
    if (!visible || reducirMovimiento()) return undefined;
    let cuadro;
    const inicio = performance.now();
    const paso = (ahora) => {
      const t = Math.min((ahora - inicio) / duracion, 1);
      setMostrado(Math.round(valor * (1 - (1 - t) ** 3)));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [visible, valor, duracion]);

  return <span ref={ref}>{reducirMovimiento() ? valor : mostrado}</span>;
}
