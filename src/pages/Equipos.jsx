import { useState } from 'react';
import { esAdministrador, esSuperadmin } from '../services/usuarios';
import { enfocarPrimerError } from '../utils/formularios';
import Page from '../components/ui/Page';
import { ESTADOS_FIRMA, estadoFirma } from '../utils/firma';
import PageHeader from '../components/ui/PageHeader';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import ConfirmarEliminacion from '../components/ConfirmarEliminacion';
import SolicitarEliminacion from '../components/SolicitarEliminacion';
import { equipos, eliminarEquipo, guardarEquipo, historialEquipo, impactoEliminacion, serieDuplicada, solicitarEliminacion } from '../services/data';
import { AREAS, areasConExistentes, ESTADOS_EQUIPO, PREDETERMINADOS_TIPO, TIPOS_CON_ESPECIFICACIONES, TIPOS_CON_LINEA, TIPOS_EQUIPO, TONO_ESTADO_EQUIPO, tiposConExistentes } from '../utils/constants';
import { codigoEquipo, coincide, exportarCSV, fmtFecha, fmtTelefono, marcaModelo } from '../utils/helpers';
import { useToast } from '../hooks/useToast';
import ConCarga from '../components/ui/ConCarga';
import BarraFiltros from '../components/ui/BarraFiltros';
import TablaDatos, { Celda } from '../components/ui/TablaDatos';
import PieFormulario from '../components/ui/PieFormulario';
import ListaActividad from '../components/ui/ListaActividad';
import { useFormulario } from '../hooks/useFormulario';
import { itemActa, itemOrden, masRecientePrimero } from '../utils/actividad';
import Documentos from '../components/Documentos';
import AdjuntosNuevos from '../components/AdjuntosNuevos';
import { subirAdjuntos } from '../utils/adjuntos';

const FORM_VACIO = { tipo: TIPOS_EQUIPO[0], marca: '', modelo: '', serie: '', telefono: '', ram: '', almacenamiento: '', area: AREAS[0], estado: 'Disponible', fechaIngreso: '', obs: '' };

function EquiposContenido({ user }) {
  const { notificar } = useToast();
  const esAdmin = esAdministrador(user);
  const esSuper = esSuperadmin(user);

  const [lista, setLista] = useState(() => equipos.listar());
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');

  const { form, setForm, errores, setErrores, abrir, cerrar, cambiar } = useFormulario();
  const [editandoId, setEditandoId] = useState(null);
  const [porEliminar, setPorEliminar] = useState(null);
  const [impacto, setImpacto] = useState(null);
  const [porSolicitar, setPorSolicitar] = useState(null);
  const [hojaDeVida, setHojaDeVida] = useState(null);
  const [conDocumentos, setConDocumentos] = useState(null);
  const [adjuntos, setAdjuntos] = useState([]); // documentos que se cargan al guardar el equipo

  const refrescar = () => setLista(equipos.listar());

  const visibles = lista.filter(
    (e) =>
      (!filtroEstado || e.estado === filtroEstado) &&
      (!filtroTipo || e.tipo === filtroTipo) &&
      coincide(busqueda, codigoEquipo(e.id), e.tipo, e.marca, e.modelo, e.serie, e.hostname, e.telefono, e.area, e.responsable),
  );

  const conLinea = form !== null && TIPOS_CON_LINEA.includes(form.tipo);
  const conEspecs = form !== null && TIPOS_CON_ESPECIFICACIONES.includes(form.tipo);

  const abrirNuevo = () => {
    setAdjuntos([]);
    setEditandoId(null);
    abrir({ ...FORM_VACIO, fechaIngreso: new Date().toISOString().slice(0, 10) });
  };

  const abrirEditar = (equipo) => {
    setAdjuntos([]);
    setEditandoId(equipo.id);
    abrir({ ...FORM_VACIO, ...equipo });
  };

  // Al cambiar el tipo se rellenan marca y modelo de los equipos que ya los tienen definidos (impresoras y escáner),
  // sin pisar lo que el usuario haya escrito a mano.
  const cambiarTipo = (e) => {
    const tipo = e.target.value;
    setForm((f) => {
      const antes = PREDETERMINADOS_TIPO[f.tipo] ?? {};
      const ahora = PREDETERMINADOS_TIPO[tipo] ?? {};
      const campo = (c) => (!f[c].trim() || f[c] === antes[c] ? (ahora[c] ?? '') : f[c]);
      return { ...f, tipo, marca: campo('marca'), modelo: campo('modelo'), telefono: TIPOS_CON_LINEA.includes(tipo) ? f.telefono : '',
        ram: TIPOS_CON_ESPECIFICACIONES.includes(tipo) ? f.ram : '', almacenamiento: TIPOS_CON_ESPECIFICACIONES.includes(tipo) ? f.almacenamiento : '' };
    });
    setErrores((er) => ({ ...er, tipo: undefined, telefono: undefined }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    const nuevos = {};
    if (!form.marca.trim()) nuevos.marca = 'Indica la marca.';
    if (!form.modelo.trim()) nuevos.modelo = 'Indica el modelo.';
    if (!form.serie.trim()) nuevos.serie = 'El serial es obligatorio.';
    else if (serieDuplicada(form.serie, editandoId)) nuevos.serie = 'Ya existe un equipo con ese serial.';
    if (conLinea) {
      const digitos = form.telefono.replace(/\D/g, '').replace(/^57(?=\d{10}$)/, '');
      if (!digitos) nuevos.telefono = 'Escribe el número de teléfono.';
      else if (!/^\d{10}$/.test(digitos)) nuevos.telefono = 'El teléfono debe tener 10 dígitos.';
    }
    if (Object.keys(nuevos).length) {
      setErrores(nuevos);
      enfocarPrimerError();
      return;
    }

    const datos = {
      tipo: form.tipo,
      marca: form.marca.trim(),
      modelo: form.modelo.trim(),
      serie: form.serie.trim(),
      telefono: conLinea ? form.telefono.replace(/\D/g, '').replace(/^57(?=\d{10}$)/, '') : '',
      ram: conEspecs ? form.ram.trim() : '',
      almacenamiento: conEspecs ? form.almacenamiento.trim() : '',
      area: form.area,
      fechaIngreso: form.fechaIngreso,
      obs: form.obs.trim(),
    };

    const res = await guardarEquipo(editandoId, editandoId ? { ...datos, estado: form.estado } : datos);
    if (!res.ok) {
      if (res.campo) setErrores({ [res.campo]: res.error });
      else notificar(res.error, 'error');
      return;
    }
    const docs = await subirAdjuntos('equipo', res.equipo.id, adjuntos, notificar);
    setAdjuntos([]);
    const conDocs = docs ? ` con ${docs} ${docs === 1 ? 'documento' : 'documentos'}` : '';
    notificar(editandoId ? `Equipo actualizado${conDocs}.` : `Equipo ${codigoEquipo(res.equipo.id)} registrado${conDocs}.`, 'exito');
    cerrar();
    refrescar();
  };

  // El superadministrador borra (tras ver qué más se pierde); el colaborador solo puede pedirlo.
  const pedirEliminar = async (e) => {
    setImpacto(null);
    setPorEliminar(e);
    const r = await impactoEliminacion('equipo', e.id);
    setImpacto(r.ok ? r.impacto : { actas: 0, ordenes: 0, documentos: 0 });
  };

  const enviarSolicitud = async (motivo) => {
    const r = await solicitarEliminacion('equipo', porSolicitar.id, motivo);
    if (r.ok) {
      setPorSolicitar(null);
      notificar('Solicitud enviada. El superadministrador debe aprobarla.', 'exito');
    }
    return r;
  };

  const confirmarEliminar = async (codigoIT) => {
    const res = await eliminarEquipo(porEliminar.id, codigoIT);
    if (!res.ok) return res; // código incorrecto u otro error: el aviso sigue abierto y lo muestra
    setPorEliminar(null);
    notificar('Equipo eliminado.', 'exito');
    refrescar();
    return res;
  };

  const exportar = () =>
    exportarCSV(
      'equipos',
      [
        { clave: 'codigo', titulo: 'Código' },
        { clave: 'tipo', titulo: 'Tipo' },
        { clave: 'marca', titulo: 'Marca' },
        { clave: 'modelo', titulo: 'Modelo' },
        { clave: 'serie', titulo: 'Serial' },
        { clave: 'telefono', titulo: 'Teléfono' },
        { clave: 'hostname', titulo: 'Hostname' },
        { clave: 'ram', titulo: 'Memoria RAM' },
        { clave: 'almacenamiento', titulo: 'Almacenamiento' },
        { clave: 'area', titulo: 'Área' },
        { clave: 'responsable', titulo: 'Responsable' },
        { clave: 'estado', titulo: 'Estado' },
        { clave: 'fechaIngreso', titulo: 'Fecha de ingreso' },
      ],
      visibles.map((e) => ({ ...e, codigo: codigoEquipo(e.id) })),
    );

  // Hoja de vida: unifica actas y órdenes del equipo en una sola línea de tiempo.
  const historial = hojaDeVida
    ? (() => {
        const { actas, ordenes } = historialEquipo(hojaDeVida.id);
        return [
          ...actas.map((a) =>
            itemActa(a, { detalle: a.colaborador, badge: <Badge tono={ESTADOS_FIRMA[estadoFirma(a)].tono}>{ESTADOS_FIRMA[estadoFirma(a)].texto}</Badge> }),
          ),
          ...ordenes.map((o) => itemOrden(o, o.desc)),
        ].sort(masRecientePrimero);
      })()
    : [];

  return (
    <>
      <Page>
        <PageHeader titulo="Inventario de equipos" descripcion="Registro técnico de cada dispositivo de la planta, con su estado y responsable.">
          <Button variante="acento" onClick={abrirNuevo}>+ Nuevo equipo</Button>
          <Button variante="claro" onClick={exportar} disabled={!visibles.length}>
            Exportar CSV
          </Button>
        </PageHeader>

        <BarraFiltros
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          placeholder="Código, serie, marca, responsable…"
          filtros={[
            { etiqueta: 'Estado', valor: filtroEstado, onCambiar: setFiltroEstado, opciones: ESTADOS_EQUIPO },
            { etiqueta: 'Tipo', valor: filtroTipo, onCambiar: setFiltroTipo, opciones: tiposConExistentes(lista.map((e) => e.tipo)) },
          ]}
        />

        <TablaDatos
          titulo="Listado de equipos"
          columnas={['Código', 'Equipo', 'Serial', 'Área', 'Responsable', 'Estado', { texto: 'Acciones', derecha: true }]}
          datos={visibles}
          total={lista.length}
          unidad="equipos"
          vacio={lista.length === 0 ? 'Aún no hay equipos. Registra el primero con "+ Nuevo equipo".' : 'Ningún equipo coincide con la búsqueda.'}
          renderFila={(e) => (
            <>
              <Celda className="font-mono text-xs text-ink-soft">{codigoEquipo(e.id)}</Celda>
              <Celda>
                <p className="font-semibold text-ink">{e.tipo}</p>
                <p className="text-xs text-ink-soft">{marcaModelo(e)}</p>
                {e.telefono && <p className="text-xs text-ink-soft">Tel. {fmtTelefono(e.telefono)}</p>}
              </Celda>
              <Celda className="font-mono text-xs text-ink-soft">{e.serie}</Celda>
              <Celda className="text-ink-soft">{e.area}</Celda>
              <Celda className="text-ink-soft">{e.responsable || '—'}</Celda>
              <Celda><Badge tono={TONO_ESTADO_EQUIPO[e.estado]}>{e.estado}</Badge></Celda>
              <Celda>
                <div className="flex justify-end gap-2">
                  <Button variante="secundario" tamano="sm" onClick={() => setConDocumentos(e)}>Documentos</Button>
                  <Button variante="secundario" tamano="sm" onClick={() => setHojaDeVida(e)}>Hoja de vida</Button>
                  <Button variante="secundario" tamano="sm" onClick={() => abrirEditar(e)}>Editar</Button>
                  {esSuper && <Button variante="peligroSuave" tamano="sm" onClick={() => pedirEliminar(e)}>Eliminar</Button>}
                  {esAdmin && !esSuper && <Button variante="peligroSuave" tamano="sm" onClick={() => setPorSolicitar(e)}>Solicitar eliminación</Button>}
                </div>
              </Celda>
            </>
          )}
        />
      </Page>

      {/* Crear / editar */}
      <Modal abierto={form !== null} titulo={editandoId ? `Editar ${codigoEquipo(editandoId)}` : 'Nuevo equipo'} onCerrar={cerrar} ancho="max-w-2xl">
        {form && (
          <form onSubmit={guardar} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input as="select" label="Tipo de equipo" value={form.tipo} onChange={cambiarTipo} opciones={tiposConExistentes(lista.map((e) => e.tipo))} />
              <Input as="select" label="Área" value={form.area} onChange={cambiar('area')} opciones={areasConExistentes(lista.map((e) => e.area))} />
              <Input label="Marca" value={form.marca} onChange={cambiar('marca')} error={errores.marca} required />
              <Input label="Modelo" value={form.modelo} onChange={cambiar('modelo')} error={errores.modelo} required />
              <Input label="Serial" value={form.serie} onChange={cambiar('serie')} error={errores.serie} required />
              {conLinea && (
                <Input label="Número de teléfono" value={form.telefono} onChange={cambiar('telefono')} error={errores.telefono} inputMode="tel" autoComplete="off" placeholder="Ej.: 313 401 0142" required />
              )}
              {conEspecs && (
                <>
                  <Input label="Memoria RAM" value={form.ram} onChange={cambiar('ram')} maxLength={40} autoComplete="off" placeholder="Ej.: 16 GB" />
                  <Input label="Almacenamiento" value={form.almacenamiento} onChange={cambiar('almacenamiento')} maxLength={60} autoComplete="off" placeholder="Ej.: SSD 512 GB" />
                </>
              )}
              <Input label="Fecha de ingreso" type="date" value={form.fechaIngreso} onChange={cambiar('fechaIngreso')} />
              {editandoId && (
                <>
                  <Input as="select" label="Estado" value={form.estado} onChange={cambiar('estado')} opciones={ESTADOS_EQUIPO} />
                  <Input label="Responsable actual" value={form.responsable || '—'} readOnly />
                </>
              )}
            </div>
            <Input as="textarea" rows="3" label="Observaciones" value={form.obs} onChange={cambiar('obs')} placeholder="Accesorios, características, notas técnicas…" />
            <AdjuntosNuevos titulo="Documentos (opcional)" archivos={adjuntos} onCambio={setAdjuntos} />
            {!editandoId && <p className="text-xs text-ink-muted">El equipo se registra como "Disponible"; pasa a "Asignado" al generar un acta de entrega.</p>}
            <PieFormulario onCancelar={cerrar} textoGuardar={editandoId ? 'Guardar cambios' : 'Registrar equipo'} />
          </form>
        )}
      </Modal>

      {/* Documentos del equipo */}
      <Modal abierto={conDocumentos !== null} titulo={conDocumentos ? `Documentos · ${codigoEquipo(conDocumentos.id)}` : ''} onCerrar={() => setConDocumentos(null)} ancho="max-w-2xl">
        {conDocumentos && (
          <div className="space-y-4">
            <p className="text-sm text-ink-soft">{[conDocumentos.tipo, marcaModelo(conDocumentos)].filter(Boolean).join(' · ')} · Serial {conDocumentos.serie}</p>
            <Documentos entidad="equipo" id={conDocumentos.id} />
          </div>
        )}
      </Modal>

      {/* Hoja de vida */}
      <Modal abierto={hojaDeVida !== null} titulo={hojaDeVida ? `Hoja de vida · ${codigoEquipo(hojaDeVida.id)}` : ''} onCerrar={() => setHojaDeVida(null)} ancho="max-w-2xl">
        {hojaDeVida && (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {[
                ['Equipo', [hojaDeVida.tipo, marcaModelo(hojaDeVida)].filter(Boolean).join(' · ')],
                ['Serial', hojaDeVida.serie],
                ...(hojaDeVida.telefono ? [['Teléfono', fmtTelefono(hojaDeVida.telefono)]] : []),
                ...(hojaDeVida.hostname ? [['Hostname', hojaDeVida.hostname]] : []),
                ...(hojaDeVida.ram ? [['Memoria RAM', hojaDeVida.ram]] : []),
                ...(hojaDeVida.almacenamiento ? [['Almacenamiento', hojaDeVida.almacenamiento]] : []),
                ['Área', hojaDeVida.area],
                ['Responsable', hojaDeVida.responsable || '—'],
                ['Ingreso', fmtFecha(hojaDeVida.fechaIngreso)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs uppercase font-bold text-ink-muted">{k}</dt>
                  <dd className="text-ink mt-0.5">{v}</dd>
                </div>
              ))}
              <div>
                <dt className="text-xs uppercase font-bold text-ink-muted">Estado</dt>
                <dd className="mt-0.5"><Badge tono={TONO_ESTADO_EQUIPO[hojaDeVida.estado]}>{hojaDeVida.estado}</Badge></dd>
              </div>
              {hojaDeVida.obs && (
                <div className="col-span-2">
                  <dt className="text-xs uppercase font-bold text-ink-muted">Observaciones</dt>
                  <dd className="text-ink-soft mt-0.5">{hojaDeVida.obs}</dd>
                </div>
              )}
            </dl>

            <Documentos entidad="equipo" id={hojaDeVida.id} />

            <section>
              <h3 className="text-sm font-bold uppercase tracking-wider text-brand-700 mb-3">Historial</h3>
              {historial.length === 0 ? (
                <p className="text-sm text-ink-soft">Este equipo aún no tiene actas ni órdenes de mantenimiento.</p>
              ) : (
                <ListaActividad items={historial} marco />
              )}
            </section>
          </div>
        )}
      </Modal>

      <ConfirmarEliminacion
        abierto={porEliminar !== null}
        entidad="equipo"
        nombre={porEliminar ? `${codigoEquipo(porEliminar.id)} (${porEliminar.tipo} ${marcaModelo(porEliminar)})` : ''}
        impacto={impacto}
        onConfirmar={confirmarEliminar}
        onCancelar={() => setPorEliminar(null)}
      />
      <SolicitarEliminacion
        abierto={porSolicitar !== null}
        entidad="equipo"
        nombre={porSolicitar ? `${codigoEquipo(porSolicitar.id)} (${porSolicitar.tipo} ${marcaModelo(porSolicitar)})` : ''}
        onEnviar={enviarSolicitud}
        onCancelar={() => setPorSolicitar(null)}
      />
    </>
  );
}

export default function Equipos(props) {
  return (
    <ConCarga clave="equipos" esqueleto={{ banner: true }}>
      <EquiposContenido {...props} />
    </ConCarga>
  );
}
