import { useCallback, useEffect, useState } from 'react';

// Enrutador mínimo basado en el hash (#/equipos): la URL cambia, el botón "atrás"
// funciona y recargar la página mantiene la sección actual. Sin dependencias.
const leerRuta = () => window.location.hash.replace(/^#\/?/, '') || 'home';

export function useRoute() {
  const [ruta, setRuta] = useState(leerRuta);

  useEffect(() => {
    const alCambiar = () => setRuta(leerRuta());
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const navegar = useCallback((destino, { reemplazar = false } = {}) => {
    const hash = `#/${destino}`;
    if (reemplazar) window.location.replace(hash);
    else window.location.hash = hash;
    // Se actualiza el estado de inmediato (sin esperar al evento hashchange) para que
    // una redirección pendiente no pise esta navegación.
    setRuta(destino);
  }, []);

  return [ruta, navegar];
}
