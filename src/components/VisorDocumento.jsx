import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { esPdf, fmtTamano } from '../utils/documentos';

const FOCALIZABLES = 'button:not([disabled]), a[href]';

// Vista previa de un documento (imagen o PDF) sin descargarlo. Va encima de cualquier ventana abierta:
// maneja sus propias teclas (Escape cierra solo el visor, ← → cambian de documento) y su propio foco.
//   documentos: los que se pueden ver · indice: el que se muestra · obtener(doc) → { ok, blob } · descargar(doc)
export default function VisorDocumento({ documentos, indice, onCambiar, onCerrar, obtener, descargar }) {
  const doc = documentos[indice];
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const panel = useRef(null);
  const cerrar = useRef(onCerrar);
  const cambiar = useRef(onCambiar);
  useEffect(() => {
    cerrar.current = onCerrar;
    cambiar.current = onCambiar;
  });

  // Se pide el contenido cada vez que cambia el documento y se libera al salir.
  useEffect(() => {
    let vigente = true;
    let propia = '';
    // Al cambiar de documento se limpia lo anterior y se pide el nuevo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl('');
    setError('');
    Promise.resolve(obtener(doc)).then((r) => {
      if (!vigente) return;
      if (!r.ok) return setError(r.error);
      propia = URL.createObjectURL(r.blob);
      return setUrl(propia);
    });
    return () => {
      vigente = false;
      if (propia) URL.revokeObjectURL(propia);
    };
  }, [doc, obtener]);

  useEffect(() => {
    const anterior = document.activeElement;
    const alPulsar = (e) => {
      e.stopPropagation(); // la ventana de abajo no debe enterarse (cerraría o robaría el foco)
      if (e.key === 'Escape') {
        e.preventDefault();
        cerrar.current();
      } else if (e.key === 'ArrowLeft') cambiar.current(-1);
      else if (e.key === 'ArrowRight') cambiar.current(1);
      else if (e.key === 'Tab' && panel.current) {
        const lista = [...panel.current.querySelectorAll(FOCALIZABLES)];
        if (!lista.length) return;
        const primero = lista[0];
        const ultimo = lista[lista.length - 1];
        if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
        else if (!panel.current.contains(document.activeElement)) { e.preventDefault(); primero.focus(); }
      }
    };
    window.addEventListener('keydown', alPulsar, true); // en captura: llega antes que el Modal de abajo
    panel.current?.querySelector('[data-cerrar]')?.focus();
    return () => {
      window.removeEventListener('keydown', alPulsar, true);
      if (anterior && document.contains(anterior)) anterior.focus();
    };
  }, []);

  if (!doc) return null;
  const varios = documentos.length > 1;
  const boton = 'inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-semibold px-3 py-2 cursor-pointer transition-colors';

  return createPortal(
    <div ref={panel} role="dialog" aria-modal="true" aria-label={`Vista previa de ${doc.nombre}`} className="fixed inset-0 z-[70] bg-black/85 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="font-bold truncate max-w-[60vw]" title={doc.nombre}>{doc.nombre}</p>
          <p className="text-xs text-white/70">{fmtTamano(doc.tamano)}{varios ? ` · ${indice + 1} de ${documentos.length}` : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {url && <a href={url} target="_blank" rel="noopener noreferrer" className={boton}>Abrir en otra pestaña</a>}
          <button type="button" className={boton} onClick={() => descargar(doc)}>Descargar</button>
          <button type="button" data-cerrar className={`${boton} bg-white text-ink hover:bg-white/90`} onClick={onCerrar}>Cerrar ✕</button>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center px-2 pb-4">
        {varios && (
          <button type="button" aria-label="Documento anterior" onClick={() => onCambiar(-1)} className={`${boton} absolute left-3 top-1/2 -translate-y-1/2 z-10 text-xl px-3 py-3`}>‹</button>
        )}
        {error ? (
          <p role="alert" className="text-white bg-danger-700 rounded-xl px-5 py-4">{error}</p>
        ) : !url ? (
          <p className="text-white/80" role="status">Abriendo documento…</p>
        ) : esPdf(doc) ? (
          <iframe src={url} title={doc.nombre} className="w-full h-full max-w-5xl bg-white rounded-lg" />
        ) : (
          <img src={url} alt={doc.nombre} className="max-w-full max-h-full object-contain rounded-lg bg-white" />
        )}
        {varios && (
          <button type="button" aria-label="Documento siguiente" onClick={() => onCambiar(1)} className={`${boton} absolute right-3 top-1/2 -translate-y-1/2 z-10 text-xl px-3 py-3`}>›</button>
        )}
      </div>
    </div>,
    document.body,
  );
}
