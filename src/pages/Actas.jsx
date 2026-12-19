import { useState } from 'react';
import { esAdministrador, esSuperadmin } from '../services/usuarios';
import { enfocarPrimerError } from '../utils/formularios';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import ConfirmarEliminacion from '../components/ConfirmarEliminacion';
import SolicitarEliminacion from '../components/SolicitarEliminacion';
import { actas, detalleActa, eliminarActa, equipos, impactoEliminacion, registrarActa, solicitarEliminacion } from '../services/data';
import AdjuntosNuevos from '../components/AdjuntosNuevos';
import { subirAdjuntos } from '../utils/adjuntos';
import { ESTADOS_FIRMA, estadoFirma } from '../utils/firma';
import ModalEnviarFirma from '../components/ModalEnviarFirma';
import ModalVerificarFirma from '../components/ModalVerificarFirma';
import { ACCESORIOS_POR_TIPO, areasConExistentes, TIPO_CAMBIO, TIPOS_ACTA, TIPOS_ACTA_TODOS, TIPOS_CON_ESPECIFICACIONES, TONO_TIPO_ACTA, tiposConExistentes } from '../utils/constants';
import { cambiosDe, esCambio } from '../utils/cambios';
import FormularioCambio from '../components/FormularioCambio';
import { codigoActa, coincide, exportarCSV, fmt } from '../utils/helpers';
import { imprimirActa } from '../utils/imprimirActa';
import { descargarActaPdf } from '../utils/pdfActa';
import { descargarExcelAuditoria } from '../utils/excelAuditoria';
import { useToast } from '../hooks/useToast';
import ConCarga from '../components/ui/ConCarga';
import BarraFiltros from '../components/ui/BarraFiltros';
import TablaDatos, { Celda } from '../components/ui/TablaDatos';
import PieFormulario from '../components/ui/PieFormulario';
import SelectorEquipo from '../components/SelectorEquipo';
import Documentos from '../components/Documentos';
import { useFormulario } from '../hooks/useFormulario';

const FORM_VACIO = { tipo: TIPOS_ACTA[0], tipoEquipo: '', accesorios: {}, equipoId: '', hostname: '', colaborador: '', cedula: '', area: '', cargo: '', celular: '', correo: '', obs: '' };

function ActasContenido({ user, onNavigate }) {
  const { notificar } = useToast();
  const esAdmin = esAdministrador(user);
  const esSuper = esSuperadmin(user);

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
  const [impacto, setImpacto] = useState(null);
  const [porSolicitar, setPorSolicitar] = useState(null);
  const [paraEnviar, setParaEnviar] = useState(null);
  const [paraRevisar, setParaRevisar] = useState(null);
  const [conDocumentos, setConDocumentos] = useState(null);
  const [adjuntos, setAdjuntos] = useState([]); // documentos que se cargan junto con el acta nueva
  const [conCambios, setConCambios] = useState(null); // acta cuyos cambios posteriores se están viendo

  const refrescar = () => setLista(actas.listar());

  const visibles = lista.filter(
    (a) =>
      (!filtroTipo || a.tipo === filtroTipo) &&
      (!filtroFirma || estadoFirma(a) === filtroFirma) &&
      coincide(busqueda, codigoActa(a.id), a.colaborador, a.cedula, a.serie, a.hostname, a.dispositivo, a.modelo),
  );

  // Entrega y préstamo salen de los equipos disponibles; la devolución, de los asignados.
  const equiposElegibles = form
    ? equipos.listar().filter((e) => e.estado === (form.tipo === 'Devolución' ? 'Asignado' : 'Disponible') && (!form.tipoEquipo || e.tipo === form.tipoEquipo))
    : [];

  // Accesorios según el equipo principal (por el tipo elegido o por el equipo seleccionado): PC de mesa → teclado y mouse;
  // laptop → monitor, teclado, mouse y base refrigerante. Cada uno se elige del inventario y es opcional.
  const equipoPrincipal = form?.equipoId ? equipos.obtener(Number(form.equipoId)) : null;
  const tipoPrincipal = equipoPrincipal?.tipo ?? form?.tipoEquipo ?? '';
  // Laptop y PC de mesa llevan hostname (obligatorio): con él se sabe a qué área pertenece el equipo.
  const conHostname = equipoPrincipal ? TIPOS_CON_ESPECIFICACIONES.includes(equipoPrincipal.tipo) : false;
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

  const cambiarTipoEquipo = (e) => {
    setForm((f) => ({ ...f, tipoEquipo: e.target.value, equipoId: '', hostname: '', accesorios: {} }));
    setErrores((er) => ({ ...er, equipoId: undefined }));
  };

  const cambiarTipo = (e) => {
    setForm((f) => ({ ...f, tipo: e.target.value, equipoId: '', hostname: '', colaborador: '', accesorios: {} }));
    setErrores({});
  };

  const elegirEquipo = (e) => {
    const equipoId = e.target.value;
    const equipo = equipos.obtener(Number(equipoId));
    setForm((f) => ({
      ...f,
      equipoId,
      // El equipo recuerda su último hostname: se sugiere y se puede cambiar.
      hostname: equipo?.hostname ?? '',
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
    if (conHostname) {
      const h = form.hostname.trim();
      if (!h) nuevos.hostname = 'Escribe el hostname asignado al equipo.';
      else if (!/^[A-Za-z0-9-]{1,15}$/.test(h)) nuevos.hostname = 'Solo letras, números y guiones, sin espacios (máximo 15).';
    }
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
    const res = await registrarActa({ ...form, hostname: conHostname ? form.hostname.trim().toUpperCase() : '', equipoId: Number(form.equipoId), accesorios }, user);
    if (!res.ok) {
      if (res.campo && res.campo in nuevos) setErrores({ [res.campo]: res.error });
      else notificar(res.error, 'error');
      return;
    }
    // Los documentos elegidos se suben al acta ya creada.
    const docs = await subirAdjuntos('acta', res.acta.id, adjuntos, notificar);
    setAdjuntos([]);
    notificar(`Acta ${codigoActa(res.acta.id)} guardada${docs ? ` con ${docs} ${docs === 1 ? 'documento' : 'documentos'}` : ''}. Pulsa "Enviar a firmar" para mandársela al colaborador.`, 'exito');
    cerrar();
    refrescar();
  };

  // La ventana se abre en el momento del clic (si no, el navegador la bloquea) y se llena cuando llega el detalle con la firma.
  const imprimir = (acta) => {
    if (!imprimirActa(acta.tieneFirma ? detalleActa(acta.id) : acta)) notificar('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para este sitio.', 'error');
  };

  // Descarga el acta en PDF. Si ya está firmada y verificada se pide el detalle para incluir la firma.
  const descargar = async (acta) => {
    try {
      await descargarActaPdf(acta.tieneFirma ? await detalleActa(acta.id) : acta);
    } catch {
      notificar('No se pudo generar el PDF. Inténtalo de nuevo.', 'error');
    }
  };

  // La lista no trae la imagen de la firma (pesa): se pide el detalle al abrir la revisión.
  const revisar = async (a) => setParaRevisar(await detalleActa(a.id));

  // El superadministrador borra (tras ver qué más se pierde); el colaborador solo puede pedirlo.
  const pedirEliminar = async (a) => {
    setImpacto(null);
    setPorEliminar(a);
    const r = await impactoEliminacion('acta', a.id);
    setImpacto(r.ok ? r.impacto : { documentos: 0 });
  };

  const enviarSolicitud = async (motivo) => {
    const r = await solicitarEliminacion('acta', porSolicitar.id, motivo);
    if (r.ok) {
      setPorSolicitar(null);
      notificar('Solicitud enviada. El superadministrador debe aprobarla.', 'exito');
    }
    return r;
  };

  const confirmarEliminar = async (codigoIT) => {
    const res = await eliminarActa(porEliminar.id, codigoIT);
    if (!res.ok) return res; // código incorrecto u otro error: el aviso sigue abierto y lo muestra
    notificar(`Acta ${codigoActa(porEliminar.id)} eliminada.`, 'exito');
    setPorEliminar(null);
    refrescar();
    return res;
  };

  // Excel de auditoría con todo el inventario y todas las actas (no depende de los filtros de la pantalla).
  const exportarExcel = async () => {
    try {
      await descargarExcelAuditoria({ equipos: equipos.listar(), actas: actas.listar() });
    } catch {
      notificar('No se pudo generar el Excel. Inténtalo de nuevo.', 'error');
    }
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
          <Button variante="claro" onClick={exportarExcel} title="Excel con 3 hojas: equipos hoy, historial de actas y cambios y bajas">
            Excel de auditoría
          </Button>
        </PageHeader>

        <BarraFiltros
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          placeholder="N.º de acta, colaborador, cédula, serie…"
          filtros={[
            { etiqueta: 'Tipo', valor: filtroTipo, onCambiar: setFiltroTipo, opciones: TIPOS_ACTA_TODOS },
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
                {esCambio(a) ? (
                  <>
                    {a.cambio && <p className="text-xs text-ink-soft">↻ {a.cambio.retirado.tipo}: {a.cambio.retirado.serie} → <strong className="text-ink">{a.cambio.nuevo.serie}</strong></p>}
                    {a.cambio && <p className="text-xs text-ink-muted max-w-60">{a.cambio.motivo} · retirado: {a.cambio.destino}{a.cambio.detalle ? ` · ${a.cambio.detalle}` : ''}</p>}
                    {a.actaOrigenId && <p className="text-xs text-ink-muted">Complementa {codigoActa(a.actaOrigenId)}</p>}
                  </>
                ) : (
                  <>
                    {a.accesorios?.length > 0 && <p className="text-xs text-ink-soft">+ {a.accesorios.map((x) => x.tipo).join(', ')}</p>}
                    {cambiosDe(a, lista).length > 0 && (
                      <button type="button" onClick={() => setConCambios(a)} className="mt-1 text-xs font-semibold text-accent-700 bg-accent-50 border border-accent-200 rounded-md px-2 py-0.5 hover:bg-accent-100 cursor-pointer">
                        ↻ {cambiosDe(a, lista).length} {cambiosDe(a, lista).length === 1 ? 'cambio posterior' : 'cambios posteriores'}
                      </button>
                    )}
                  </>
                )}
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
                  <Button variante="secundario" tamano="sm" onClick={() => descargar(a)} title="Descargar PDF" aria-label={`Descargar el PDF de ${codigoActa(a.id)}`} className="!px-2.5 text-brand-700 border-brand-600">
                    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
                  </Button>
                  {esSuper && <Button variante="peligroSuave" tamano="sm" onClick={() => pedirEliminar(a)}>Eliminar</Button>}
                  {esAdmin && !esSuper && <Button variante="peligroSuave" tamano="sm" onClick={() => setPorSolicitar(a)}>Solicitar eliminación</Button>}
                </div>
              </Celda>
            </>
          )}
        />
      </Page>

      <Modal abierto={form !== null} titulo="Nueva acta de equipos" onCerrar={cerrar} ancho="max-w-2xl">
        {form && form.tipo === TIPO_CAMBIO && (
          <FormularioCambio
            user={user}
            lista={lista}
            onCancelar={cerrar}
            onGuardado={() => { cerrar(); refrescar(); }}
            cabecera={(
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input as="select" label="Tipo de acta" value={form.tipo} onChange={cambiarTipo} opciones={TIPOS_ACTA_TODOS} />
                <Input label="Técnico responsable" value={user.nombre} readOnly />
              </div>
            )}
          />
        )}
        {form && form.tipo !== TIPO_CAMBIO && (
          <form onSubmit={guardar} className="space-y-6" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input as="select" label="Tipo de acta" value={form.tipo} onChange={cambiarTipo} opciones={TIPOS_ACTA_TODOS} />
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
              {conHostname && (
                <Input
                  label="Hostname asignado"
                  value={form.hostname}
                  onChange={(e) => { setForm((f) => ({ ...f, hostname: e.target.value.toUpperCase().replace(/\s/g, '') })); setErrores((er) => ({ ...er, hostname: undefined })); }}
                  error={errores.hostname}
                  maxLength={15}
                  autoComplete="off"
                  placeholder="Ej.: ASTADMEEEMAN"
                  className="mt-4"
                  required
                />
              )}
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

            <AdjuntosNuevos titulo="2. Documentos (opcional)" archivos={adjuntos} onCambio={setAdjuntos} />

            <section>
              <h3 className="text-sm font-semibold text-brand-700 uppercase tracking-wider mb-3">3. Datos del colaborador</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Nombre completo" value={form.colaborador} onChange={cambiar('colaborador')} error={errores.colaborador} required />
                <Input label="Número de cédula" value={form.cedula} onChange={cambiar('cedula')} error={errores.cedula} inputMode="numeric" required />
                <Input as="select" label="Área o dependencia" value={form.area} onChange={cambiar('area')} error={errores.area} todos="Selecciona el área…" opciones={areasConExistentes([form.area])} required />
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

      <Modal abierto={conCambios !== null} titulo={conCambios ? `Cambios posteriores a ${codigoActa(conCambios.id)}` : ''} onCerrar={() => setConCambios(null)} ancho="max-w-2xl">
        {conCambios && (
          <div className="space-y-3">
            <p className="text-sm text-ink-soft">
              El acta {codigoActa(conCambios.id)} no se modifica: queda como se firmó. Estos son los accesorios que se cambiaron después. Esta información es solo para IT y no sale en el acta impresa.
            </p>
            {cambiosDe(conCambios, lista).map((c) => (
              <div key={c.id} className="rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 text-sm">
                <p className="text-ink">
                  <strong>{fmt(c.fecha)}</strong> · {c.cambio.retirado.tipo} {c.cambio.retirado.serie} → <strong>{c.cambio.nuevo.serie}</strong> · acta <strong className="text-brand-700">{codigoActa(c.id)}</strong>{' '}
                  <Badge tono={ESTADOS_FIRMA[estadoFirma(c)].tono}>{ESTADOS_FIRMA[estadoFirma(c)].texto}</Badge>
                </p>
                <p className="text-xs text-ink-soft mt-1">
                  Motivo: {c.cambio.motivo} · El retirado quedó: <strong>{c.cambio.destino}</strong> · Técnico: {c.tecnico}
                  {c.cambio.detalle ? ` · ${c.cambio.detalle}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {paraEnviar && <ModalEnviarFirma acta={paraEnviar} onCerrar={() => setParaEnviar(null)} onCambio={refrescar} />}
      {paraRevisar && <ModalVerificarFirma acta={paraRevisar} user={user} onCerrar={() => setParaRevisar(null)} onCambio={refrescar} />}

      <ConfirmarEliminacion
        abierto={porEliminar !== null}
        entidad="acta"
        nombre={porEliminar ? `el acta ${codigoActa(porEliminar.id)} de ${porEliminar.colaborador}` : ''}
        impacto={impacto}
        onConfirmar={confirmarEliminar}
        onCancelar={() => setPorEliminar(null)}
      />
      <SolicitarEliminacion
        abierto={porSolicitar !== null}
        entidad="acta"
        nombre={porSolicitar ? `el acta ${codigoActa(porSolicitar.id)} de ${porSolicitar.colaborador}` : ''}
        onEnviar={enviarSolicitud}
        onCancelar={() => setPorSolicitar(null)}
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
