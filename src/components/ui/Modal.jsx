import { useEffect, useId, useRef } from 'react';

// Ventana modal accesible: se cierra con Escape o al hacer clic fuera, bloquea el scroll del fondo,
// mantiene el foco del teclado dentro de la ventana (Tab y Mayús+Tab dan la vuelta) y, al cerrarla,
// devuelve el foco al botón que la abrió.
const FOCALIZABLES = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const visibles = (contenedor) => [...contenedor.querySelectorAll(FOCALIZABLES)].filter((el) => el.getClientRects().length > 0);

export default function Modal({ abierto, titulo, onCerrar, ancho = 'max-w-lg', children }) {
  const idTitulo = useId();
  const panel = useRef(null);
  // onCerrar suele ser una función nueva en cada render; se guarda en una ref para que el
  // efecto de abajo solo corra al abrir/cerrar (si no, robaba el foco en cada tecla escrita).
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });

  useEffect(() => {
    if (!abierto) return undefined;
    const anterior = document.activeElement;
    const alPulsar = (e) => {
      if (e.key === 'Escape') return cerrar.current();
      if (e.key !== 'Tab' || !panel.current) return undefined;
      const lista = visibles(panel.current);
      if (lista.length === 0) {
        e.preventDefault();
        return panel.current.focus();
      }
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      const dentro = panel.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === primero || document.activeElement === panel.current || !dentro)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (document.activeElement === ultimo || !dentro)) {
        e.preventDefault();
        primero.focus();
      }
      return undefined;
    };
    document.addEventListener('keydown', alPulsar);
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      document.removeEventListener('keydown', alPulsar);
      document.body.style.overflow = overflowPrevio;
      // Solo se devuelve el foco si el botón sigue en la página (si la pantalla cambió, no hay a dónde volver).
      if (anterior instanceof HTMLElement && document.contains(anterior)) anterior.focus({ preventScroll: true });
    };
  }, [abierto]);

  if (!abierto) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className={`bg-surface border border-line text-ink rounded-2xl w-full ${ancho} max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl focus:outline-none`}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <h2 id={idTitulo} className="text-xl font-bold text-ink">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="text-ink-muted hover:text-ink text-2xl leading-none transition-colors"
          >
            &times;
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
