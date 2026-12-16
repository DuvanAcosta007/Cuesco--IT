import { useState } from 'react';
import { esAdministrador } from '../services/usuarios';
import { enfocarPrimerError } from '../utils/formularios';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import { cambiarEstadoOrden, editarOrden, eliminarOrden, equipos, ordenes, registrarOrden } from '../services/data';
import { ESTADOS_ORDEN, TIPOS_ORDEN, TONO_ESTADO_ORDEN, TONO_TIPO_ORDEN } from '../utils/constants';
import { codigoEquipo, codigoOrden, coincide, estadoDe, exportarCSV, fmt } from '../utils/helpers';
import { useToast } from '../hooks/useToast';
import { useVisible } from '../hooks/useVisible';
import ConCarga from '../components/ui/ConCarga';
import Indicadores from '../components/ui/Indicadores';
import BarraFiltros from '../components/ui/BarraFiltros';
import PieFormulario from '../components/ui/PieFormulario';
import SelectorEquipo from '../components/SelectorEquipo';
import { useFormulario } from '../hooks/useFormulario';

const FORM_VACIO = { equipoId: '', tipo: TIPOS_ORDEN[0], desc: '' };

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
  const esAdmin = esAdministrador(user);

  const [lista, setLista] = useState(() => ordenes.listar());
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');

  const { form, errores, setErrores, abrir, cerrar, cambiar } = useFormulario();
  const [editandoId, setEditandoId] = useState(null);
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
    abrir(FORM_VACIO);
  };

  const abrirEditar = (orden) => {
    setEditandoId(orden.id);
    abrir({ equipoId: String(orden.equipoId ?? ''), tipo: orden.tipo, desc: orden.desc });
  };

  const guardar = async (e) => {
    e.preventDefault();
    const nuevos = {};
    if (!editandoId && !form.equipoId) nuevos.equipoId = 'Selecciona un equipo.';
    if (form.desc.trim().length < 5) nuevos.desc = 'Describe la novedad (mínimo 5 caracteres).';
    if (Object.keys(nuevos).length) {
      setErrores(nuevos);
      enfocarPrimerError();
      return;
    }

    if (editandoId) {
      const res = await editarOrden(editandoId, form);
      if (res?.ok === false) return notificar(res.error, 'error');
      notificar(`Orden ${codigoOrden(editandoId)} actualizada.`, 'exito');
    } else {
      const res = await registrarOrden({ ...form, equipoId: Number(form.equipoId) }, user);
      if (!res.ok) {
        notificar(res.error, 'error');
        return;
      }
      notificar(`Orden ${codigoOrden(res.orden.id)} creada. El equipo pasa a "En mantenimiento".`, 'exito');
    }
    cerrar();
    refrescar();
  };

  const avanzar = async (orden) => {
    const { estado } = SIGUIENTE[estadoDe(orden)];
    const res = await cambiarEstadoOrden(orden.id, estado);
    if (res?.ok === false) {
      notificar(res.error, 'error');
      return refrescar();
    }
    notificar(`Orden ${codigoOrden(orden.id)}: ${estado.toLowerCase()}.`, 'exito');
    refrescar();
  };

  const confirmarEliminar = async () => {
    const res = await eliminarOrden(porEliminar.id);
    if (res?.ok === false) notificar(res.error, 'error');
    else notificar(`Orden ${codigoOrden(porEliminar.id)} eliminada.`, 'exito');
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
          <Button variante="acento" onClick={abrirNueva}>+ Nueva orden de servicio</Button>
          <Button variante="claro" onClick={exportar} disabled={!visibles.length}>
            Exportar CSV
          </Button>
        </PageHeader>

        <Indicadores
          items={[
            { etiqueta: 'Abiertas', valor: abiertas, acento: abiertas ? 'ambar' : 'verde', detalle: 'Sin iniciar' },
            { etiqueta: 'En proceso', valor: enProceso, acento: 'azul', detalle: 'Con técnico trabajando' },
            { etiqueta: 'Cerradas', valor: cerradas, acento: 'verde', detalle: `de ${total} órdenes` },
            { etiqueta: 'Preventivos', valor: total ? `${Math.round((preventivos / total) * 100)}%` : '—', detalle: `${preventivos} preventivos · ${total - preventivos} correctivos` },
          ]}
        />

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

        <BarraFiltros
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          placeholder="Orden, equipo, serie, descripción…"
          filtros={[
            { etiqueta: 'Tipo', valor: filtroTipo, onCambiar: setFiltroTipo, opciones: TIPOS_ORDEN },
            { etiqueta: 'Estado', valor: filtroEstado, onCambiar: setFiltroEstado, opciones: ESTADOS_ORDEN },
          ]}
        />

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
                      {esAdmin && <Button variante="peligroSuave" tamano="sm" onClick={() => setPorEliminar(o)}>Eliminar</Button>}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </Page>

      <Modal abierto={form !== null} titulo={editandoId ? `Editar ${codigoOrden(editandoId)}` : 'Nueva orden de servicio'} onCerrar={cerrar}>
        {form && (
          <form onSubmit={guardar} className="space-y-4" noValidate>
            {!editandoId && (
              <SelectorEquipo
                label="Equipo o dispositivo"
                value={form.equipoId}
                onChange={cambiar('equipoId')}
                error={errores.equipoId}
                equipos={equiposActivos}
                detalle={(eq) => eq.area}
                vacio="No hay equipos registrados"
              />
            )}
            <Input
              as="select"
              label="Tipo de mantenimiento"
              value={form.tipo}
              onChange={cambiar('tipo')}
              opciones={[
                { valor: 'Preventivo', texto: 'Preventivo programado' },
                { valor: 'Correctivo', texto: 'Correctivo urgente' },
              ]}
            />
            <Input as="textarea" rows="3" label="Descripción de la novedad" value={form.desc} onChange={cambiar('desc')} error={errores.desc} required />
            <PieFormulario onCancelar={cerrar} textoGuardar={editandoId ? 'Guardar cambios' : 'Guardar orden'} />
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

export default function Mantenimientos(props) {
  return (
    <ConCarga clave="mantenimientos" esqueleto={{ banner: true, indicadores: true, tarjetas: true }}>
      <MantenimientosContenido {...props} />
    </ConCarga>
  );
}
