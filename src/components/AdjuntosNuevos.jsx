import { useRef } from 'react';
import Button from './ui/Button';
import { MODO_API } from '../services/data';
import { ACEPTAR, errorArchivo, fmtTamano, MAX_BYTES, MAX_BYTES_DEMO } from '../utils/documentos';
import { useToast } from '../hooks/useToast';

// Botón "+ Cargar documento" para formularios de registros nuevos: elige los archivos, los muestra en una lista
// y quien lo usa los sube al guardar (con subirAdjuntos). Es opcional.
//   <AdjuntosNuevos titulo="2. Documentos (opcional)" archivos={adjuntos} onCambio={setAdjuntos} />
export default function AdjuntosNuevos({ titulo = 'Documentos (opcional)', archivos, onCambio }) {
  const { notificar } = useToast();
  const entrada = useRef(null);
  const maximo = MODO_API ? MAX_BYTES : MAX_BYTES_DEMO;

  const elegir = (e) => {
    const elegidos = [...e.target.files];
    e.target.value = ''; // permite volver a elegir el mismo archivo
    const buenos = [];
    for (const a of elegidos) {
      const problema = errorArchivo(a, maximo);
      if (problema) notificar(problema, 'error');
      else buenos.push(a);
    }
    if (buenos.length) onCambio([...archivos, ...buenos]);
  };

  return (
    <section aria-label="Documentos">
      <h3 className="text-sm font-semibold text-brand-700 uppercase tracking-wider mb-3">{titulo}</h3>
      <div className="flex flex-wrap items-center gap-3">
        <Button variante="acento" tamano="sm" onClick={() => entrada.current?.click()}>+ Cargar documento</Button>
        <span className="text-xs text-ink-muted">PDF, imágenes, Word o Excel · máximo {fmtTamano(maximo)} por archivo. Se cargan al guardar.</span>
        <input ref={entrada} type="file" accept={ACEPTAR} multiple onChange={elegir} className="sr-only" tabIndex={-1} aria-label="Elegir documentos para cargar" />
      </div>
      {archivos.length > 0 && (
        <ul className="mt-3 divide-y divide-line border border-line rounded-xl">
          {archivos.map((a, i) => (
            <li key={`${a.name}-${i}`} className="px-4 py-2 flex items-center justify-between gap-3">
              <span className="text-sm text-ink truncate">{a.name} <span className="text-xs text-ink-soft">· {fmtTamano(a.size)}</span></span>
              <Button variante="peligroSuave" tamano="sm" onClick={() => onCambio(archivos.filter((_, j) => j !== i))} aria-label={`Quitar ${a.name}`}>Quitar</Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
