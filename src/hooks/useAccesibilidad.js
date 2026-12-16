import { useSyncExternalStore } from 'react';
import { actualizar, obtener, restablecer, suscribir } from '../utils/accesibilidad';

export function useAccesibilidad() {
  const prefs = useSyncExternalStore(suscribir, obtener);
  return { prefs, actualizar, restablecer };
}
