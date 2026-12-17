import { useCallback, useEffect, useRef, useState } from 'react';
import Button from './ui/Button';
import VisorDocumento from './VisorDocumento';
import { descargarDocumento, eliminarDocumento, listarDocumentos, MODO_API, obtenerDocumento, subirDocumento } from '../services/data';
import { ACEPTAR, errorArchivo, fmtTamano, MAX_BYTES, MAX_BYTES_DEMO, tipoVisible } from '../utils/documentos';
import { fmt } from '../utils/helpers';
import { useToast } from '../hooks/useToast';

// Documentos cargados a un equipo o a un acta (acta firmada escaneada, factura, fotos…).
//   <Documentos entidad="equipo" id={5} />   ·   <Documentos entidad="acta" id={12} />
export default function Documentos({ entidad, id }) {
  const { notificar } = useToast();
  const entrada = useRef(null);
  const [lista, setLista] = useState(null); // null = cargando
  const [error, setError] = useState('');
  const [subiendo, setSubiendo] = useState('');
  const [porEliminar, setPorEliminar] = useState(null);
  const [descargando, setDescargando] = useState(null);
  const [viendo, setViendo] = useState(null); // id del documento que se está viendo

  const cargar = useCallback(async () => {
    const r = await listarDocumentos(entidad, id);
    if (r.ok) {
      setLista(r.documentos);
      setError('');
    } else {
      setLista([]);
      setError(r.error);
    }
  }, [entidad, id]);

  useEffect(() => {
    // Se pide la lista al abrir (y al cambiar de equipo o acta).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  const maximo = MODO_API ? MAX_BYTES : MAX_BYTES_DEMO;

  const alElegir = async (e) => {
    const archivos = [...e.target.files];
    e.target.value = ''; // permite volver a elegir el mismo archivo
    let subidos = 0;
    for (const archivo of archivos) {
      const problema = errorArchivo(archivo, maximo);
      if (problema) {
        notificar(problema, 'error');
        continue;
      }
      setSubiendo(archivo.name);
      const r = await subirDocumento(entidad, id, archivo);
      if (r.ok) subidos += 1;
      else notificar(r.error, 'error');
    }
    setSubiendo('');
    if (subidos) {
      notificar(subidos === 1 ? 'Documento cargado.' : `${subidos} documentos cargados.`, 'exito');
      await cargar();
    }
  };

  const descargar = async (doc) => {
    setDescargando(doc.id);
    const r = await descargarDocumento(doc);
    setDescargando(null);
    if (!r.ok) notificar(r.error, 'error');
  };

  // Los que se pueden ver sin descargar (imágenes y PDF), en el orden de la lista; el visor navega entre ellos.
  const visibles = (lista ?? []).filter((d) => tipoVisible(d));
  const posicionVista = visibles.findIndex((d) => d.id === viendo);
  const moverVista = (paso) => setViendo(visibles[(posicionVista + paso + visibles.length) % visibles.length].id);

  const eliminar = async (doc) => {
    const r = await eliminarDocumento(doc.id);
    setPorEliminar(null);
    if (r.ok) notificar('Documento eliminado.', 'exito');
    else notificar(r.error, 'error');
    await cargar();
  };

  return (
    <section aria-label="Documentos">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-brand-700">Documentos</h3>
        <Button variante="acento" tamano="sm" onClick={() => entrada.current?.click()} disabled={Boolean(subiendo)}>
          {subiendo ? 'Cargando…' : '+ Cargar documento'}
        </Button>
        <input ref={entrada} type="file" accept={ACEPTAR} multiple onChange={alElegir} className="sr-only" tabIndex={-1} aria-label="Elegir documentos para cargar" />
      </div>
      <p className="text-xs text-ink-muted mb-3">PDF, imágenes (PNG o JPG), Word o Excel · máximo {fmtTamano(maximo)} por archivo. Los PDF y las imágenes se pueden ver sin descargarlos.</p>
      <p className="sr-only" role="status" aria-live="polite">{subiendo ? `Cargando ${subiendo}` : ''}</p>

      {error && <p role="alert" className="text-sm text-danger-700 mb-3">{error}</p>}

      {lista === null ? (
        <p className="text-sm text-ink-soft">Cargando documentos…</p>
      ) : lista.length === 0 ? (
        !error && <p className="text-sm text-ink-soft">Aún no hay documentos. Carga aquí el acta firmada, la factura o fotos del equipo.</p>
      ) : (
        <ul className="divide-y divide-line border border-line rounded-xl">
          {lista.map((d) => (
            <li key={d.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink truncate max-w-72 sm:max-w-96" title={d.nombre}>{d.nombre}</p>
                <p className="text-xs text-ink-soft">{fmtTamano(d.tamano)} · {fmt(d.creadoEn)} · {d.subidoPor}</p>
              </div>
              {porEliminar === d.id ? (
                <div className="flex items-center gap-2" role="group" aria-label={`Confirmar eliminar ${d.nombre}`}>
                  <span className="text-xs text-ink-soft">¿Eliminar?</span>
                  <Button variante="peligro" tamano="sm" onClick={() => eliminar(d)}>Sí, eliminar</Button>
                  <Button variante="secundario" tamano="sm" onClick={() => setPorEliminar(null)}>No</Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {tipoVisible(d) && (
                    <Button variante="acento" tamano="sm" onClick={() => setViendo(d.id)} aria-label={`Ver ${d.nombre}`}>Ver</Button>
                  )}
                  <Button variante="secundario" tamano="sm" onClick={() => descargar(d)} disabled={descargando === d.id} aria-label={`Descargar ${d.nombre}`}>
                    {descargando === d.id ? 'Descargando…' : 'Descargar'}
                  </Button>
                  <Button variante="peligroSuave" tamano="sm" onClick={() => setPorEliminar(d.id)} aria-label={`Eliminar ${d.nombre}`}>Eliminar</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {posicionVista >= 0 && (
        <VisorDocumento documentos={visibles} indice={posicionVista} onCambiar={moverVista} onCerrar={() => setViendo(null)} obtener={obtenerDocumento} descargar={descargar} />
      )}
    </section>
  );
}
