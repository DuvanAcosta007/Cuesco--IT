import { useState } from 'react';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Stat from '../components/ui/Stat';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import { cambiarEstadoOrden, editarOrden, eliminarOrden, equipos, ordenes, registrarOrden } from '../services/data';
import { ESTADOS_ORDEN, TIPOS_ORDEN, TONO_ESTADO_ORDEN, TONO_TIPO_ORDEN } from '../utils/constants';
import { codigoEquipo, codigoOrden, coincide, exportarCSV, fmt } from '../utils/helpers';
import { useToast } from '../hooks/useToast';
import { useVisible } from '../hooks/useVisible';
import { useCarga } from '../hooks/useCarga';
import CargandoPagina from '../components/ui/CargandoPagina';

const FORM_VACIO = { equipoId: '', tipo: TIPOS_ORDEN[0], desc: '' };

// Las órdenes antiguas no tenían estado: se consideran abiertas.
const estadoDe = (o) => o.estado ?? 'Abierta';

const SIGUIENTE = {
  Abierta: { estado: 'En proceso', texto: 'Iniciar' },
  'En proceso': { estado: 'Cerrada', texto: 'Cerrar orden' },
  Cerrada: { estado: 'Abierta', texto: 'Reabrir' },
};

// Barra de avance: se llena cuando llega a la pantalla
function BarraAvance({ porcentaje }) {
  const [ref, visible] = useVisible({ umbral: 0.5 });
  return (
    <div
      ref={ref}
      className="w-full bg-page rounded-full h-3 overflow-hidden border border-line"
      role="progressbar"
      aria-valuenow={porcentaje}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Porcentaje de órdenes cerradas"
    >
      <div className="bg-accent-500 h-full rounded-full transition-[width] duration-[1800ms] ease-out" style={{ width: visible ? `${porcentaje}%` : '0%' }} />
    </div>
  );
}

function MantenimientosContenido({ user }) {
  const { notificar } = useToast();
  const esAdmin = user.rol === 'admin';

  const [lista, setLista] = useState(() => ordenes.listar());
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  const [form, setForm] = useState(null);
  const [editandoId, setEditandoId] = useState(null);
  const [errores, setErrores] = useState({});
  const [porEliminar, setPorEliminar] = useState(null);

  const refrescar = () => setLista(ordenes.listar());

  const total = lista.length;
  const cerradas = lista.filter((o) => estadoDe(o) === 'Cerrada').length;
  const enProceso = lista.filter((o) => estadoDe(o) === 'En proceso').length;
  const abiertas = lista.filter((o) => estadoDe(o) === 'Abierta').length;
  const preventivos = lista.filter((o) => o.tipo === 'Preventivo').length;
  const porcentajeCierre = total ? Math.round((cerradas / total) * 100) : 0;

  const visibles = lista.filter(
    (o) =>
      (!filtroTipo || o.tipo === filtroTipo) &&
      (!filtroEstado || estadoDe(o) === filtroEstado) &&
      coincide(busqueda, codigoOrden(o.id), o.equipo, o.serie, o.area, o.desc),
  );

  // Solo se pueden abrir órdenes para equipos que no estén dados de baja.
  const equiposActivos = equipos.listar().filter((e) => e.estado !== 'Dado de baja');

  const abrirNueva = () => {
    setEditandoId(null);
    setErrores({});
    setForm(FORM_VACIO);
  };

  const abrirEditar = (orden) => {
    setEditandoId(orden.id);
    setErrores({});
    setForm({ equipoId: String(orden.equipoId ?? ''), tipo: orden.tipo, desc: orden.desc });
  };

  const cambiar = (campo) => (e) => {
    setForm({ ...form, [campo]: e.target.value });
    setErrores({ ...errores, [campo]: undefined });
  };

  const guardar = (e) => {
    e.preventDefault();
    const nuevos = {};
    if (!editandoId && !form.equipoId) nuevos.equipoId = 'Selecciona un equipo.';
    if (form.desc.trim().length < 5) nuevos.desc = 'Describe la novedad (mínimo 5 caracteres).';
    if (Object.keys(nuevos).length) {
      setErrores(nuevos);
      return;
    }

    if (editandoId) {
      editarOrden(editandoId, form);
      notificar(`Orden ${codigoOrden(editandoId)} actualizada.`, 'exito');
    } else {
      const res = registrarOrden({ ...form, equipoId: Number(form.equipoId) }, user);
      if (!res.ok) {
        notificar(res.error, 'error');
        return;
      }
      notificar(`Orden ${codigoOrden(res.orden.id)} creada. El equipo pasa a "En mantenimiento".`, 'exito');
    }
    setForm(null);
    refrescar();
  };

  const avanzar = (orden) => {
    const { estado } = SIGUIENTE[estadoDe(orden)];
    cambiarEstadoOrden(orden.id, estado);
    notificar(`Orden ${codigoOrden(orden.id)}: ${estado.toLowerCase()}.`, 'exito');
    refrescar();
  };

  const confirmarEliminar = () => {
    eliminarOrden(porEliminar.id);
    notificar(`Orden ${codigoOrden(porEliminar.id)} eliminada.`, 'exito');
    setPorEliminar(null);
    refrescar();
  };

  const exportar = () =>
    exportarCSV(
      'ordenes-mantenimiento',
      [
        { clave: 'numero', titulo: 'Orden' },
        { clave: 'fechaTxt', titulo: 'Fecha' },
        { clave: 'equipo', titulo: 'Equipo' },
        { clave: 'serie', titulo: 'Serie' },
        { clave: 'tipo', titulo: 'Tipo' },
        { clave: 'estadoTxt', titulo: 'Estado' },
        { clave: 'area', titulo: 'Área' },
        { clave: 'desc', titulo: 'Descripción' },
        { clave: 'cierreTxt', titulo: 'Fecha de cierre' },
      ],
      visibles.map((o) => ({ ...o, numero: codigoOrden(o.id), fechaTxt: fmt(o.fecha), estadoTxt: estadoDe(o), cierreTxt: o.fechaCierre ? fmt(o.fechaCierre) : '' })),
    );

  return (
    <>
      <Page>
        <PageHeader titulo="Centro de mantenimiento técnico" descripcion="Órdenes de servicio preventivo y correctivo de la planta.">
          <Button onClick={abrirNueva}>+ Nueva orden de servicio</Button>
          <Button variante="secundario" onClick={exportar} disabled={!visibles.length}>
            Exportar CSV
          </Button>
        </PageHeader>

        <section aria-label="Indicadores" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat retraso={0} etiqueta="Abiertas" valor={abiertas} acento={abiertas ? 'ambar' : 'verde'} detalle="Sin iniciar" />
          <Stat retraso={1} etiqueta="En proceso" valor={enProceso} acento="azul" detalle="Con técnico trabajando" />
          <Stat retraso={2} etiqueta="Cerradas" valor={cerradas} acento="verde" detalle={`de ${total} órdenes`} />
          <Stat retraso={3} etiqueta="Preventivos" valor={total ? `${Math.round((preventivos / total) * 100)}%` : '—'} detalle={`${preventivos} preventivos · ${total - preventivos} correctivos`} />
        </section>

        <Card>
          <div className="flex justify-between items-center mb-3">
            <div>
              <h2 className="text-lg font-bold text-ink">Avance de cierre</h2>
              <p className="text-ink-soft text-xs sm:text-sm">{cerradas} de {total} órdenes cerradas.</p>
            </div>
            <span className="text-2xl md:text-3xl font-extrabold text-accent-700">{porcentajeCierre}%</span>
          </div>
          <BarraAvance porcentaje={porcentajeCierre} />
        </Card>

        <Card className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5">
          <Input label="Buscar" type="search" placeholder="Orden, equipo, serie, descripción…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <Input as="select" label="Tipo" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
            <option value="">Todos</option>
            {TIPOS_ORDEN.map((t) => <option key={t}>{t}</option>)}
          </Input>
          <Input as="select" label="Estado" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="">Todos</option>
            {ESTADOS_ORDEN.map((s) => <option key={s}>{s}</option>)}
          </Input>
        </Card>

        <div>
          <h2 className="text-xl font-bold text-ink mb-4">Órdenes registradas</h2>
          {visibles.length === 0 ? (
            <Card className="text-center text-sm text-ink-soft">
              {lista.length === 0 ? 'Aún no hay órdenes de servicio.' : 'Ninguna orden coincide con la búsqueda.'}
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibles.map((o, i) => {
                const estado = estadoDe(o);
                return (
                  <Card key={o.id} retraso={i % 3} className="flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start gap-2 mb-1">
                        <span className="font-mono text-xs text-ink-soft">{codigoOrden(o.id)}</span>
                        <div className="flex gap-2">
                          <Badge tono={TONO_TIPO_ORDEN[o.tipo]}>{o.tipo}</Badge>
                          <Badge tono={TONO_ESTADO_ORDEN[estado]}>{estado}</Badge>
                        </div>
                      </div>
                      <h3 className="text-lg font-bold text-ink">{o.equipo}</h3>
                      <p className="text-xs text-ink-soft font-medium mt-1 mb-3">
                        📍 <span className="text-ink">{o.area}</span>
                        {o.equipoId ? <> · {codigoEquipo(o.equipoId)}</> : null}
                        {o.serie ? <> · <span className="font-mono">{o.serie}</span></> : null}
                      </p>
                      <p className="text-sm text-ink-soft leading-relaxed">{o.desc}</p>
                      <p className="text-xs text-ink-muted mt-3">
                        Abierta {fmt(o.fecha)}{o.fechaCierre ? ` · Cerrada ${fmt(o.fechaCierre)}` : ''}{o.tecnico ? ` · ${o.tecnico}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-line">
                      <Button tamano="sm" variante={estado === 'Cerrada' ? 'secundario' : 'primario'} onClick={() => avanzar(o)}>
                        {SIGUIENTE[estado].texto}
                      </Button>
                      <Button variante="secundario" tamano="sm" onClick={() => abrirEditar(o)}>Editar</Button>
                      {esAdmin && <Button variante="peligro" tamano="sm" onClick={() => setPorEliminar(o)}>Eliminar</Button>}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </Page>

      <Modal abierto={form !== null} titulo={editandoId ? `Editar ${codigoOrden(editandoId)}` : 'Nueva orden de servicio'} onCerrar={() => setForm(null)}>
        {form && (
          <form onSubmit={guardar} className="space-y-4" noValidate>
            {!editandoId && (
              <Input as="select" label="Equipo o dispositivo" value={form.equipoId} onChange={cambiar('equipoId')} error={errores.equipoId}>
                <option value="">{equiposActivos.length ? 'Selecciona un equipo…' : 'No hay equipos registrados'}</option>
                {equiposActivos.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {codigoEquipo(eq.id)} · {eq.tipo} {eq.marca} {eq.modelo} ({eq.area})
                  </option>
                ))}
              </Input>
            )}
            <Input as="select" label="Tipo de mantenimiento" value={form.tipo} onChange={cambiar('tipo')}>
              <option value="Preventivo">Preventivo programado</option>
              <option value="Correctivo">Correctivo urgente</option>
            </Input>
            <Input as="textarea" rows="3" label="Descripción de la novedad" value={form.desc} onChange={cambiar('desc')} error={errores.desc} required />
            <div className="flex items-center gap-3 pt-4 border-t border-line">
              <Button variante="secundario" onClick={() => setForm(null)} className="flex-1">Cancelar</Button>
              <Button type="submit" className="flex-1">{editandoId ? 'Guardar cambios' : 'Guardar orden'}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        abierto={porEliminar !== null}
        titulo="Eliminar orden"
        mensaje={porEliminar ? `¿Eliminar la orden ${codigoOrden(porEliminar.id)} de "${porEliminar.equipo}"? Esta acción no se puede deshacer.` : ''}
        textoConfirmar="Eliminar"
        onConfirmar={confirmarEliminar}
        onCancelar={() => setPorEliminar(null)}
      />
    </>
  );
}

// Al entrar se muestra un esqueleto de carga (igual que en el Dashboard) y luego el contenido.
export default function Mantenimientos({ user }) {
  const cargando = useCarga();
  if (cargando) return <CargandoPagina indicadores tarjetas />;
  return <MantenimientosContenido {...{ user }} />;
}
