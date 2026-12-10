import { useRef, useState } from 'react';
import { esAdministrador } from '../services/usuarios';
import { enfocarPrimerError } from '../utils/formularios';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import { actas, detalleActa, eliminarActa, equipos, MODO_API, registrarActa, subirDocumento } from '../services/data';
import { ACEPTAR, errorArchivo, fmtTamano, MAX_BYTES, MAX_BYTES_DEMO } from '../utils/documentos';
import { ESTADOS_FIRMA, estadoFirma } from '../utils/firma';
import ModalEnviarFirma from '../components/ModalEnviarFirma';
import ModalVerificarFirma from '../components/ModalVerificarFirma';
import { ACCESORIOS_POR_TIPO, AREAS, TIPOS_ACTA, TONO_TIPO_ACTA, tiposConExistentes } from '../utils/constants';
import { codigoActa, coincide, exportarCSV, fmt } from '../utils/helpers';
import { imprimirActa } from '../utils/imprimirActa';
import { useToast } from '../hooks/useToast';
import ConCarga from '../components/ui/ConCarga';
import BarraFiltros from '../components/ui/BarraFiltros';
import TablaDatos, { Celda } from '../components/ui/TablaDatos';
import PieFormulario from '../components/ui/PieFormulario';
import SelectorEquipo from '../components/SelectorEquipo';
import Documentos from '../components/Documentos';
import { useFormulario } from '../hooks/useFormulario';

const FORM_VACIO = { tipo: TIPOS_ACTA[0], tipoEquipo: '', accesorios: {}, equipoId: '', colaborador: '', cedula: '', area: '', cargo: '', celular: '', correo: '', obs: '' };

function ActasContenido({ user, onNavigate }) {
  const { notificar } = useToast();
  const esAdmin = esAdministrador(user);

  const [lista, setLista] = useState(() => actas.listar());
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroFirma, setFiltroFirma] = useState(() => {
    // Viene del Dashboard (tarjeta «Actas por firmar»): se usa una sola vez.
    try {
      const f = sessionStorage.getItem('filtro-firma-actas') || '';
      sessionStorage.removeItem('filtro-firma-actas');
      return f;
    } catch {
      return '';
    }
  });

  const { form, setForm, errores, setErrores, abrir, cerrar, cambiar } = useFormulario();
  const [porEliminar, setPorEliminar] = useState(null);
  const [paraEnviar, setParaEnviar] = useState(null);
  const [paraRevisar, setParaRevisar] = useState(null);
  const [conDocumentos, setConDocumentos] = useState(null);
  const [adjuntos, setAdjuntos] = useState([]); // documentos que se cargan junto con el acta nueva
  const entradaAdjuntos = useRef(null);
  const maximoArchivo = MODO_API ? MAX_BYTES : MAX_BYTES_DEMO;

  const refrescar = () => setLista(actas.listar());

  const visibles = lista.filter(
    (a) =>
      (!filtroTipo || a.tipo === filtroTipo) &&
      (!filtroFirma || estadoFirma(a) === filtroFirma) &&
      coincide(busqueda, codigoActa(a.id), a.colaborador, a.cedula, a.serie, a.dispositivo, a.modelo),
  );

  // Entrega y préstamo salen de los equipos disponibles; la devolución, de los asignados.
  const equiposElegibles = form
    ? equipos.listar().filter((e) => e.estado === (form.tipo === 'Devolución' ? 'Asignado' : 'Disponible') && (!form.tipoEquipo || e.tipo === form.tipoEquipo))
    : [];

  // Accesorios según el equipo principal (por el tipo elegido o por el equipo seleccionado): PC de mesa → teclado y mouse;
  // laptop → monitor, teclado, mouse y base refrigerante. Cada uno se elige del inventario y es opcional.
  const equipoPrincipal = form?.equipoId ? equipos.obtener(Number(form.equipoId)) : null;
  const tipoPrincipal = equipoPrincipal?.tipo ?? form?.tipoEquipo ?? '';
  const tiposAccesorio = ACCESORIOS_POR_TIPO[tipoPrincipal] ?? [];
  const opcionesAccesorio = (tipo) =>
    equipos.listar().filter(
      (e) =>
        e.tipo === tipo &&
        e.estado === (form.tipo === 'Devolución' ? 'Asignado' : 'Disponible') &&
        // en una devolución solo los que tiene la misma persona que el equipo principal
        (form.tipo !== 'Devolución' || !equipoPrincipal || e.responsable === equipoPrincipal.responsable),
    );

  const abrirNueva = () => {
    setAdjuntos([]);
    abrir(FORM_VACIO);
  };

  const elegirAdjuntos = (e) => {
    const nuevos = [...e.target.files];
    e.target.value = '';
    for (const a of nuevos) {
      const problema = errorArchivo(a, maximoArchivo);
      if (problema) notificar(problema, 'error');
      else setAdjuntos((lista) => [...lista, a]);
    }
  };

  const cambiarTipoEquipo = (e) => {
    setForm((f) => ({ ...f, tipoEquipo: e.target.value, equipoId: '', accesorios: {} }));
    setErrores((er) => ({ ...er, equipoId: undefined }));
  };

  const cambiarTipo = (e) => {
    setForm((f) => ({ ...f, tipo: e.target.value, equipoId: '', colaborador: '', accesorios: {} }));
    setErrores({});
  };

  const elegirEquipo = (e) => {
    const equipoId = e.target.value;
    const equipo = equipos.obtener(Number(equipoId));
    setForm((f) => ({
      ...f,
      equipoId,
      accesorios: equipo?.tipo === equipos.obtener(Number(f.equipoId))?.tipo ? f.accesorios : {},
      // En una devolución el colaborador es quien tiene el equipo asignado.
      colaborador: f.tipo === 'Devolución' && equipo ? equipo.responsable : f.colaborador,
    }));
    setErrores((er) => ({ ...er, equipoId: undefined }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    const nuevos = {};
    if (!form.equipoId) nuevos.equipoId = 'Selecciona un equipo.';
    if (form.colaborador.trim().length < 3) nuevos.colaborador = 'Escribe el nombre completo.';
    if (!/^\d{5,12}$/.test(form.cedula.trim())) nuevos.cedula = 'La cédula debe tener entre 5 y 12 dígitos.';
    if (!form.area) nuevos.area = 'Selecciona el área o dependencia.';
    if (!form.cargo.trim()) nuevos.cargo = 'Indica el cargo.';
    if (form.celular.trim() && !/^\d{10}$/.test(form.celular.replace(/\D/g, ''))) nuevos.celular = 'El celular debe tener 10 dígitos.';
    if (form.correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.correo.trim())) nuevos.correo = 'El correo no es válido.';
    if (Object.keys(nuevos).length) {
      setErrores(nuevos);
      enfocarPrimerError();
      return;
    }

    const accesorios = tiposAccesorio.map((t) => form.accesorios[t]).filter(Boolean).map(Number);
    const res = await registrarActa({ ...form, equipoId: Number(form.equipoId), accesorios }, user);
    if (!res.ok) {
      if (res.campo && res.campo in nuevos) setErrores({ [res.campo]: res.error });
      else notificar(res.error, 'error');
      return;
    }
    // Los documentos elegidos se suben al acta ya creada.
    let fallidos = 0;
    for (const archivo of adjuntos) {
      const r = await subirDocumento('acta', res.acta.id, archivo);
      if (!r.ok) {
        fallidos += 1;
        notificar(r.error, 'error');
      }
    }
    setAdjuntos([]);
    const docs = adjuntos.length - fallidos;
    notificar(`Acta ${codigoActa(res.acta.id)} guardada${docs ? ` con ${docs} ${docs === 1 ? 'documento' : 'documentos'}` : ''}. Pulsa "Enviar a firmar" para mandársela al colaborador.`, 'exito');
    cerrar();
    refrescar();
  };

  // La ventana se abre en el momento del clic (si no, el navegador la bloquea) y se llena cuando llega el detalle con la firma.
  const imprimir = (acta) => {
    if (!imprimirActa(acta.tieneFirma ? detalleActa(acta.id) : acta)) notificar('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para este sitio.', 'error');
  };

  // La lista no trae la imagen de la firma (pesa): se pide el detalle al abrir la revisión.
  const revisar = async (a) => setParaRevisar(await detalleActa(a.id));

  const confirmarEliminar = async () => {
    const res = await eliminarActa(porEliminar.id);
    setPorEliminar(null);
    if (!res.ok) notificar(res.error, 'error');
    else notificar(`Acta ${codigoActa(porEliminar.id)} eliminada.`, 'exito');
    refrescar();
  };

  const exportar = () =>
    exportarCSV(
      'actas',
      [
        { clave: 'numero', titulo: 'Acta' },
        { clave: 'fechaTxt', titulo: 'Fecha' },
        { clave: 'tipo', titulo: 'Tipo' },
        { clave: 'colaborador', titulo: 'Colaborador' },
        { clave: 'cedula', titulo: 'Cédula' },
        { clave: 'area', titulo: 'Área' },
        { clave: 'cargo', titulo: 'Cargo' },
        { clave: 'dispositivo', titulo: 'Dispositivo' },
        { clave: 'modelo', titulo: 'Marca y modelo' },
        { clave: 'serie', titulo: 'Serie' },
        { clave: 'tecnico', titulo: 'Técnico' },
        { clave: 'estadoFirma', titulo: 'Firma' },
      ],
      visibles.map((a) => ({ ...a, numero: codigoActa(a.id), fechaTxt: fmt(a.fecha), estadoFirma: ESTADOS_FIRMA[estadoFirma(a)].texto })),
    );

  return (
    <>
      <Page>
        <PageHeader titulo="Actas de equipos" descripcion="Entrega, devolución o préstamo temporal de equipos en planta.">
          <Button variante="acento" onClick={abrirNueva}>+ Nueva acta</Button>
          <Button variante="claro" onClick={exportar} disabled={!visibles.length}>
            Exportar CSV
          </Button>
        </PageHeader>

        <BarraFiltros
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          placeholder="N.º de acta, colaborador, cédula, serie…"
          filtros={[
            { etiqueta: 'Tipo', valor: filtroTipo, onCambiar: setFiltroTipo, opciones: TIPOS_ACTA },
            {
              etiqueta: 'Firma',
              valor: filtroFirma,
              onCambiar: setFiltroFirma,
              todos: 'Todas',
              opciones: [
                { valor: 'pendiente', texto: 'Pendientes de firma' },
                { valor: 'por_verificar', texto: 'Por verificar' },
                { valor: 'verificada', texto: 'Firmadas' },
                { valor: 'rechazada', texto: 'Rechazadas' },
              ],
            },
          ]}
        />

        <TablaDatos
          titulo="Historial de actas"
          columnas={['Acta', 'Tipo', 'Colaborador', 'Equipo', 'Técnico', 'Firma', { texto: 'Acciones', derecha: true }]}
          datos={visibles}
          total={lista.length}
          unidad="actas"
          vacio={lista.length === 0 ? 'Aún no hay actas registradas.' : 'Ninguna acta coincide con la búsqueda.'}
          renderFila={(a) => (
            <>
              <Celda>
                <p className="font-mono text-xs text-ink">{codigoActa(a.id)}</p>
                <p className="text-xs text-ink-muted">{fmt(a.fecha)}</p>
              </Celda>
              <Celda><Badge tono={TONO_TIPO_ACTA[a.tipo]}>{a.tipo}</Badge></Celda>
              <Celda>
                <p className="font-semibold text-ink">{a.colaborador}</p>
                <p className="text-xs text-ink-soft">CC {a.cedula} · {a.area}</p>
              </Celda>
              <Celda>
                <p className="text-ink">{a.dispositivo} {a.modelo}</p>
                <p className="text-xs font-mono text-ink-muted">{a.serie}</p>
                {a.accesorios?.length > 0 && <p className="text-xs text-ink-soft">+ {a.accesorios.map((x) => x.tipo).join(', ')}</p>}
              </Celda>
              <Celda className="text-ink-soft">{a.tecnico}</Celda>
              <Celda>
                <Badge tono={ESTADOS_FIRMA[estadoFirma(a)].tono}>{ESTADOS_FIRMA[estadoFirma(a)].texto}</Badge>
                {a.bloqueado && ['pendiente', 'rechazada'].includes(estadoFirma(a)) && <p className="text-xs text-danger-700 mt-1 max-w-48">Enlace bloqueado por cédula incorrecta. Envía uno nuevo.</p>}
                {estadoFirma(a) === 'rechazada' && a.motivoRechazo && <p className="text-xs text-danger-700 mt-1 max-w-48">{a.motivoRechazo}</p>}
              </Celda>
              <Celda>
                <div className="flex justify-end gap-2">
                  {['pendiente', 'rechazada'].includes(estadoFirma(a)) && <Button tamano="sm" onClick={() => setParaEnviar(a)}>Enviar a firmar</Button>}
                  {estadoFirma(a) === 'por_verificar' && <Button tamano="sm" onClick={() => revisar(a)}>Revisar firma</Button>}
                  {estadoFirma(a) === 'verificada' && (a.firma || a.tieneFirma) && <Button variante="secundario" tamano="sm" onClick={() => revisar(a)}>Ver firma</Button>}
                  <Button variante="secundario" tamano="sm" onClick={() => setConDocumentos(a)}>Documentos</Button>
                  <Button variante="secundario" tamano="sm" onClick={() => imprimir(a)}>Imprimir</Button>
                  {esAdmin && <Button variante="peligroSuave" tamano="sm" onClick={() => setPorEliminar(a)}>Eliminar</Button>}
                </div>
              </Celda>
            </>
          )}
        />
      </Page>

      <Modal abierto={form !== null} titulo="Nueva acta de equipos" onCerrar={cerrar} ancho="max-w-2xl">
        {form && (
          <form onSubmit={guardar} className="space-y-6" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input as="select" label="Tipo de acta" value={form.tipo} onChange={cambiarTipo} opciones={TIPOS_ACTA} />
              <Input label="Técnico responsable" value={user.nombre} readOnly />
            </div>

            <section>
              <h3 className="text-sm font-semibold text-accent-700 uppercase tracking-wider mb-3">1. Equipo</h3>
              <Input
                as="select"
                label="Tipo de equipo"
                value={form.tipoEquipo}
                onChange={cambiarTipoEquipo}
                todos="Todos los tipos"
                opciones={tiposConExistentes(equipos.listar().map((e) => e.tipo))}
                className="mb-4"
              />
              <SelectorEquipo
                label="Equipo del inventario"
                value={form.equipoId}
                onChange={elegirEquipo}
                error={errores.equipoId}
                equipos={equiposElegibles}
                detalle={(eq) => eq.serie}
                vacio={`${form.tipo === 'Devolución' ? 'No hay equipos asignados' : 'No hay equipos disponibles'}${form.tipoEquipo ? ` de tipo ${form.tipoEquipo}` : ''}`}
              />
              {tiposAccesorio.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-soft mb-2">Accesorios que se {form.tipo === 'Devolución' ? 'devuelven' : 'entregan'} con el equipo (opcional)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {tiposAccesorio.map((t) => (
                      <SelectorEquipo
                        key={t}
                        label={t}
                        value={form.accesorios[t] ?? ''}
                        onChange={(e) => setForm((f) => ({ ...f, accesorios: { ...f.accesorios, [t]: e.target.value } }))}
                        equipos={opcionesAccesorio(t)}
                        detalle={(eq) => eq.serie}
                        vacio={`No hay ${t.toLowerCase()} ${form.tipo === 'Devolución' ? 'asignados' : 'disponibles'}`}
                      />
                    ))}
                  </div>
                </div>
              )}
              {equiposElegibles.length === 0 && form.tipo !== 'Devolución' && (
                <p className="mt-2 text-xs text-ink-soft">
                  Registra el equipo primero en{' '}
                  <button type="button" onClick={() => onNavigate('equipos')} className="text-brand-700 hover:underline">Equipos</button>.
                </p>
              )}
            </section>

            <section>
              <h3 className="text-sm font-semibold text-brand-700 uppercase tracking-wider mb-3">2. Datos del colaborador</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Nombre completo" value={form.colaborador} onChange={cambiar('colaborador')} error={errores.colaborador} required />
                <Input label="Número de cédula" value={form.cedula} onChange={cambiar('cedula')} error={errores.cedula} inputMode="numeric" required />
                <Input as="select" label="Área o dependencia" value={form.area} onChange={cambiar('area')} error={errores.area} todos="Selecciona el área…" opciones={AREAS} required />
                <Input label="Cargo" value={form.cargo} onChange={cambiar('cargo')} error={errores.cargo} required />
                <Input label="Celular (opcional)" value={form.celular} onChange={cambiar('celular')} error={errores.celular} inputMode="tel" autoComplete="off" />
                <Input label="Correo (opcional)" type="email" value={form.correo} onChange={cambiar('correo')} error={errores.correo} autoComplete="off" />
              </div>
            </section>

            <Input
              as="textarea"
              rows="3"
              label="Observaciones y estado del equipo"
              value={form.obs}
              onChange={cambiar('obs')}
              placeholder="Detalle rayones, accesorios incluidos o estado físico…"
            />

            <section>
              <h3 className="text-sm font-semibold text-brand-700 uppercase tracking-wider mb-3">3. Documentos (opcional)</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Button variante="secundario" tamano="sm" onClick={() => entradaAdjuntos.current?.click()}>+ Cargar documento</Button>
                <span className="text-xs text-ink-muted">PDF, imágenes, Word o Excel · máximo {fmtTamano(maximoArchivo)} por archivo. Se cargan al guardar el acta.</span>
                <input ref={entradaAdjuntos} type="file" accept={ACEPTAR} multiple onChange={elegirAdjuntos} className="sr-only" tabIndex={-1} aria-label="Elegir documentos para el acta" />
              </div>
              {adjuntos.length > 0 && (
                <ul className="mt-3 divide-y divide-line border border-line rounded-xl">
                  {adjuntos.map((a, i) => (
                    <li key={`${a.name}-${i}`} className="px-4 py-2 flex items-center justify-between gap-3">
                      <span className="text-sm text-ink truncate">{a.name} <span className="text-xs text-ink-soft">· {fmtTamano(a.size)}</span></span>
                      <Button variante="peligroSuave" tamano="sm" onClick={() => setAdjuntos((l) => l.filter((_, j) => j !== i))} aria-label={`Quitar ${a.name}`}>Quitar</Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <PieFormulario onCancelar={cerrar} textoGuardar="Guardar y generar acta" />
          </form>
        )}
      </Modal>

      <Modal abierto={conDocumentos !== null} titulo={conDocumentos ? `Documentos · ${codigoActa(conDocumentos.id)}` : ''} onCerrar={() => setConDocumentos(null)} ancho="max-w-2xl">
        {conDocumentos && (
          <div className="space-y-4">
            <p className="text-sm text-ink-soft">{conDocumentos.tipo} · {conDocumentos.colaborador} · {conDocumentos.dispositivo} {conDocumentos.modelo}</p>
            <Documentos entidad="acta" id={conDocumentos.id} />
          </div>
        )}
      </Modal>

      {paraEnviar && <ModalEnviarFirma acta={paraEnviar} onCerrar={() => setParaEnviar(null)} onCambio={refrescar} />}
      {paraRevisar && <ModalVerificarFirma acta={paraRevisar} user={user} onCerrar={() => setParaRevisar(null)} onCambio={refrescar} />}

      <ConfirmModal
        abierto={porEliminar !== null}
        titulo="Eliminar acta"
        mensaje={porEliminar ? `¿Eliminar el acta ${codigoActa(porEliminar.id)} de ${porEliminar.colaborador}? También se borran los documentos cargados a esta acta. Esta acción no se puede deshacer y no cambia el estado del equipo.` : ''}
        textoConfirmar="Eliminar"
        onConfirmar={confirmarEliminar}
        onCancelar={() => setPorEliminar(null)}
      />
    </>
  );
}

export default function Actas(props) {
  return (
    <ConCarga clave="actas" esqueleto={{ banner: true }}>
      <ActasContenido {...props} />
    </ConCarga>
  );
}
