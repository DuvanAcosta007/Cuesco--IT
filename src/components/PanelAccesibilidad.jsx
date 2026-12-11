import { useEffect, useId, useRef } from 'react';
import { useAccesibilidad } from '../hooks/useAccesibilidad';
import Button from './ui/Button';

const TEMAS = [
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
  { valor: 'auto', texto: 'Automático' },
];
const TEXTOS = [
  { valor: '100', texto: 'Normal' },
  { valor: '125', texto: 'Grande' },
  { valor: '150', texto: 'Muy grande' },
];

// Grupo de opciones excluyentes (tema, tamaño de texto)
function Opciones({ etiqueta, opciones, valor, onCambiar }) {
  const id = useId();
  return (
    <div>
      <p id={id} className="text-xs font-bold uppercase tracking-wide text-ink-soft mb-2">{etiqueta}</p>
      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-3 gap-2">
        {opciones.map((o) => {
          const activa = valor === o.valor;
          return (
            <button
              key={o.valor}
              type="button"
              role="radio"
              aria-checked={activa}
              onClick={() => onCambiar(o.valor)}
              className={`rounded-lg border px-2 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                activa ? 'bg-brand-700 border-brand-700 text-white' : 'bg-surface border-line text-ink hover:bg-page'
              }`}
            >
              {o.texto}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Interruptor activado/desactivado
function Interruptor({ etiqueta, descripcion, activo, onCambiar }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p id={id} className="text-sm font-semibold text-ink">{etiqueta}</p>
        <p className="text-xs text-ink-soft mt-0.5">{descripcion}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-labelledby={id}
        onClick={() => onCambiar(!activo)}
        className={`relative shrink-0 mt-0.5 w-12 h-7 rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
          activo ? 'bg-brand-700 border-brand-700' : 'bg-page border-ink-muted'
        }`}
      >
        <span aria-hidden="true" className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full transition-transform ${activo ? 'translate-x-5 bg-white' : 'bg-ink-muted'}`} />
      </button>
    </div>
  );
}

// Panel lateral de opciones de accesibilidad. No bloquea la página: los cambios se ven en vivo.
export default function PanelAccesibilidad({ abierto, onCerrar }) {
  const { prefs, actualizar, restablecer } = useAccesibilidad();
  const idTitulo = useId();
  const panel = useRef(null);
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });

  useEffect(() => {
    if (!abierto) return undefined;
    panel.current?.focus();
    const alPulsar = (e) => e.key === 'Escape' && cerrar.current();
    document.addEventListener('keydown', alPulsar);
    return () => document.removeEventListener('keydown', alPulsar);
  }, [abierto]);

  if (!abierto) return null;

  return (
    <aside
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-labelledby={idTitulo}
      tabIndex={-1}
      className="fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-surface text-ink border-l border-line shadow-2xl overflow-y-auto focus:outline-none panel-entra"
    >
      <div className="p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={idTitulo} className="text-xl font-bold text-ink">Accesibilidad</h2>
            <p className="text-xs text-ink-soft mt-1">Ajusta la página a tus necesidades. Se recuerda en este navegador.</p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar opciones de accesibilidad"
            className="text-ink-muted hover:text-ink text-2xl leading-none transition-colors"
          >
            &times;
          </button>
        </div>

        <Opciones etiqueta="Tema de color" opciones={TEMAS} valor={prefs.tema} onCambiar={(v) => actualizar({ tema: v })} />
        <Opciones etiqueta="Tamaño del texto" opciones={TEXTOS} valor={prefs.texto} onCambiar={(v) => actualizar({ texto: v })} />

        <div className="space-y-5 border-t border-line pt-5">
          <Interruptor etiqueta="Alto contraste" descripcion="Colores y bordes más marcados." activo={prefs.contraste} onCambiar={(v) => actualizar({ contraste: v })} />
          <Interruptor etiqueta="Reducir movimiento" descripcion="Quita animaciones y transiciones." activo={prefs.movimiento} onCambiar={(v) => actualizar({ movimiento: v })} />
          <Interruptor etiqueta="Fuente legible" descripcion="Letra pensada para facilitar la lectura (dislexia)." activo={prefs.fuente} onCambiar={(v) => actualizar({ fuente: v })} />
          <Interruptor etiqueta="Más espacio en el texto" descripcion="Mayor separación entre líneas, letras y palabras." activo={prefs.espaciado} onCambiar={(v) => actualizar({ espaciado: v })} />
          <Interruptor etiqueta="Subrayar enlaces" descripcion="Los enlaces se ven siempre subrayados." activo={prefs.enlaces} onCambiar={(v) => actualizar({ enlaces: v })} />
          <Interruptor etiqueta="Cursor grande" descripcion="Puntero del mouse más grande." activo={prefs.cursor} onCambiar={(v) => actualizar({ cursor: v })} />
          <Interruptor etiqueta="Foco reforzado" descripcion="Marca bien grueso el elemento activo al usar el teclado." activo={prefs.foco} onCambiar={(v) => actualizar({ foco: v })} />
        </div>

        <Button variante="secundario" className="w-full" onClick={restablecer}>
          Restablecer todo
        </Button>
      </div>
    </aside>
  );
}
