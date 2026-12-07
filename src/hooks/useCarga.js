import { useEffect, useState } from 'react';
import { reducirMovimiento } from './useRacimo';
import { MODO_API } from '../services/api';

// Pantalla de carga breve al entrar a una sección. Hoy los datos son locales; cuando exista la API,
// este estado pasará a depender de la petición real.
export const DURACION_CARGA = 450;

// Las secciones ya visitadas no vuelven a mostrar el esqueleto: cambiar de vista debe ser inmediato.
const visitadas = new Set();

// Tras la animación del logo al iniciar sesión no hace falta otra pantalla de carga: se salta la próxima.
let omitirSiguiente = false;
export const omitirProximaCarga = () => {
  omitirSiguiente = true;
};

export function useCarga(clave, ms = DURACION_CARGA) {
  const [cargando, setCargando] = useState(() => {
    const omitir = omitirSiguiente;
    queueMicrotask(() => { omitirSiguiente = false; }); // microtarea: así StrictMode (que ejecuta esto dos veces) ve lo mismo
    const ya = clave ? visitadas.has(clave) : false;
    return !omitir && !ya && !reducirMovimiento() && !MODO_API; // con API los datos ya están: no hace falta una espera ficticia
  });
  useEffect(() => {
    if (clave) visitadas.add(clave); // se marca al montar (no al renderizar) para no romper StrictMode
    if (!cargando) return undefined;
    const t = setTimeout(() => setCargando(false), ms);
    return () => clearTimeout(t);
  }, [cargando, ms, clave]);
  return cargando;
}
