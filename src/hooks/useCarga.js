import { useEffect, useState } from 'react';
import { reducirMovimiento } from './useRacimo';

// Pantalla de carga breve al entrar a una sección. Hoy los datos son locales; cuando exista la API,
// este estado pasará a depender de la petición real.
export const DURACION_CARGA = 1800;

export function useCarga(ms = DURACION_CARGA) {
  const [cargando, setCargando] = useState(() => !reducirMovimiento());
  useEffect(() => {
    if (!cargando) return undefined;
    const t = setTimeout(() => setCargando(false), ms);
    return () => clearTimeout(t);
  }, [cargando, ms]);
  return cargando;
}
