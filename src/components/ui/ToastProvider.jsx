import { useCallback, useMemo, useRef, useState } from 'react';
import { ToastContext } from '../../hooks/useToast';

const ESTILOS = {
  exito: 'border-brand-200 bg-brand-50 text-brand-900',
  error: 'border-danger-200 bg-danger-50 text-danger-700',
  info: 'border-line bg-surface text-ink',
};

export default function ToastProvider({ children }) {
  const [avisos, setAvisos] = useState([]);
  const contador = useRef(0);

  const quitar = useCallback((id) => setAvisos((a) => a.filter((x) => x.id !== id)), []);

  const notificar = useCallback(
    (mensaje, tipo = 'info') => {
      const id = ++contador.current;
      setAvisos((a) => [...a, { id, mensaje, tipo }]);
      setTimeout(() => quitar(id), 4000);
    },
    [quitar],
  );

  const valor = useMemo(() => ({ notificar }), [notificar]);

  return (
    <ToastContext.Provider value={valor}>
      {children}
      <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm">
        {avisos.map((a) => (
          <div key={a.id} className={`border rounded-xl px-4 py-3 text-sm shadow-lg flex items-start justify-between gap-3 ${ESTILOS[a.tipo]}`}>
            <span>{a.mensaje}</span>
            <button type="button" onClick={() => quitar(a.id)} aria-label="Cerrar aviso" className="opacity-60 hover:opacity-100">
              &times;
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
