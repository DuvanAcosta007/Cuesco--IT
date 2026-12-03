import { useState } from 'react';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import { equipos, eliminarEquipo, historialEquipo, serieDuplicada } from '../services/data';
import { AREAS, ESTADOS_EQUIPO, TIPOS_EQUIPO, TONO_ESTADO_EQUIPO, TONO_TIPO_ACTA, TONO_ESTADO_ORDEN } from '../utils/constants';
import { codigoActa, codigoEquipo, codigoOrden, coincide, exportarCSV, fmt, fmtFecha } from '../utils/helpers';
import { useToast } from '../hooks/useToast';
import { useCarga } from '../hooks/useCarga';
import CargandoPagina from '../components/ui/CargandoPagina';

const FORM_VACIO = { tipo: TIPOS_EQUIPO[0], marca: '', modelo: '', serie: '', area: AREAS[0], estado: 'Disponible', fechaIngreso: '', obs: '' };

function EquiposContenido({ user }) {
  const { notificar } = useToast();
  const esAdmin = user.rol === 'admin';

  const [lista, setLista] = useState(() => equipos.listar());
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');

  const [form, setForm] = useState(null); // null = cerrado
  const [editandoId, setEditandoId] = useState(null);
  const [errores, setErrores] = useState({});
  const [porEliminar, setPorEliminar] = useState(null);
  const [hojaDeVida, setHojaDeVida] = useState(null);

  const refrescar = () => setLista(equipos.listar());

  const visibles = lista.filter(
    (e) =>
      (!filtroEstado || e.estado === filtroEstado) &&
      (!filtroTipo || e.tipo === filtroTipo) &&
      coincide(busqueda, codigoEquipo(e.id), e.tipo, e.marca, e.modelo, e.serie, e.area, e.responsable),
  );

  const abrirNuevo = () => {
    setEditandoId(null);
    setErrores({});
    setForm({ ...FORM_VACIO, fechaIngreso: new Date().toISOString().slice(0, 10) });
  };

  const abrirEditar = (equipo) => {
    setEditandoId(equipo.id);
    setErrores({});
    setForm({ ...FORM_VACIO, ...equipo });
  };

  const cambiar = (campo) => (e) => {
    setForm({ ...form, [campo]: e.target.value });
    setErrores({ ...errores, [campo]: undefined });
  };

  const guardar = (e) => {
    e.preventDefault();
    const nuevos = {};
    if (!form.marca.trim()) nuevos.marca = 'Indica la marca.';
    if (!form.modelo.trim()) nuevos.modelo = 'Indica el modelo.';
    if (!form.serie.trim()) nuevos.serie = 'El número de serie es obligatorio.';
    else if (serieDuplicada(form.serie, editandoId)) nuevos.serie = 'Ya existe un equipo con esa serie.';
    if (Object.keys(nuevos).length) {
      setErrores(nuevos);
      return;
    }

    const datos = {
      tipo: form.tipo,
      marca: form.marca.trim(),
      modelo: form.modelo.trim(),
      serie: form.serie.trim(),
      area: form.area,
      fechaIngreso: form.fechaIngreso,
      obs: form.obs.trim(),
    };

    if (editandoId) {
      equipos.actualizar(editandoId, { ...datos, estado: form.estado });
      notificar('Equipo actualizado.', 'exito');
    } else {
      const creado = equipos.crear({ ...datos, estado: 'Disponible', responsable: '' });
      notificar(`Equipo ${codigoEquipo(creado.id)} registrado.`, 'exito');
    }
    setForm(null);
    refrescar();
  };

  const confirmarEliminar = () => {
    const res = eliminarEquipo(porEliminar.id);
    setPorEliminar(null);
    if (res.ok) notificar('Equipo eliminado.', 'exito');
    else notificar(res.error, 'error');
    refrescar();
  };

  const exportar = () =>
    exportarCSV(
      'equipos',
      [
        { clave: 'codigo', titulo: 'Código' },
        { clave: 'tipo', titulo: 'Tipo' },
        { clave: 'marca', titulo: 'Marca' },
        { clave: 'modelo', titulo: 'Modelo' },
        { clave: 'serie', titulo: 'Serie' },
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
          ...actas.map((a) => ({
            clave: `a${a.id}`,
            fecha: a.fecha,
            titulo: `${codigoActa(a.id)} · ${a.tipo}`,
            detalle: a.colaborador,
            badge: <Badge tono={TONO_TIPO_ACTA[a.tipo]}>{a.firmada ? 'Firmada' : 'Pendiente de firma'}</Badge>,
          })),
          ...ordenes.map((o) => ({
            clave: `o${o.id}`,
            fecha: o.fecha,
            titulo: `${codigoOrden(o.id)} · ${o.tipo}`,
            detalle: o.desc,
            badge: <Badge tono={TONO_ESTADO_ORDEN[o.estado ?? 'Abierta']}>{o.estado ?? 'Abierta'}</Badge>,
          })),
        ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
      })()
    : [];

  return (
    <>
      <Page>
        <PageHeader titulo="Inventario de equipos" descripcion="Registro técnico de cada dispositivo de la planta, con su estado y responsable.">
          <Button onClick={abrirNuevo}>+ Nuevo equipo</Button>
          <Button variante="secundario" onClick={exportar} disabled={!visibles.length}>
            Exportar CSV
          </Button>
        </PageHeader>

        <Card className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5">
          <Input label="Buscar" type="search" placeholder="Código, serie, marca, responsable…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <Input as="select" label="Estado" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="">Todos</option>
            {ESTADOS_EQUIPO.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Input>
          <Input as="select" label="Tipo" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
            <option value="">Todos</option>
            {TIPOS_EQUIPO.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Input>
        </Card>

        <Card viva={false} className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <caption className="sr-only">Listado de equipos</caption>
              <thead className="bg-page text-xs uppercase tracking-wider text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3">Código</th>
                  <th scope="col" className="px-4 py-3">Equipo</th>
                  <th scope="col" className="px-4 py-3">Serie</th>
                  <th scope="col" className="px-4 py-3">Área</th>
                  <th scope="col" className="px-4 py-3">Responsable</th>
                  <th scope="col" className="px-4 py-3">Estado</th>
                  <th scope="col" className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibles.map((e) => (
                  <tr key={e.id} className="hover:bg-page">
                    <td className="px-4 py-3 font-mono text-xs text-ink-soft">{codigoEquipo(e.id)}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{e.tipo}</p>
                      <p className="text-xs text-ink-soft">{e.marca} {e.modelo}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-soft">{e.serie}</td>
                    <td className="px-4 py-3 text-ink-soft">{e.area}</td>
                    <td className="px-4 py-3 text-ink-soft">{e.responsable || '—'}</td>
                    <td className="px-4 py-3"><Badge tono={TONO_ESTADO_EQUIPO[e.estado]}>{e.estado}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variante="secundario" tamano="sm" onClick={() => setHojaDeVida(e)}>Hoja de vida</Button>
                        <Button variante="secundario" tamano="sm" onClick={() => abrirEditar(e)}>Editar</Button>
                        {esAdmin && <Button variante="peligro" tamano="sm" onClick={() => setPorEliminar(e)}>Eliminar</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visibles.length === 0 && (
            <p className="p-8 text-center text-sm text-ink-soft">
              {lista.length === 0 ? 'Aún no hay equipos. Registra el primero con "+ Nuevo equipo".' : 'Ningún equipo coincide con la búsqueda.'}
            </p>
          )}
          <p className="px-4 py-3 text-xs text-ink-muted border-t border-line">
            Mostrando {visibles.length} de {lista.length} equipos
          </p>
        </Card>
      </Page>

      {/* Crear / editar */}
      <Modal abierto={form !== null} titulo={editandoId ? `Editar ${codigoEquipo(editandoId)}` : 'Nuevo equipo'} onCerrar={() => setForm(null)} ancho="max-w-2xl">
        {form && (
          <form onSubmit={guardar} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input as="select" label="Tipo de equipo" value={form.tipo} onChange={cambiar('tipo')}>
                {TIPOS_EQUIPO.map((t) => <option key={t}>{t}</option>)}
              </Input>
              <Input as="select" label="Área" value={form.area} onChange={cambiar('area')}>
                {AREAS.map((a) => <option key={a}>{a}</option>)}
              </Input>
              <Input label="Marca" value={form.marca} onChange={cambiar('marca')} error={errores.marca} required />
              <Input label="Modelo" value={form.modelo} onChange={cambiar('modelo')} error={errores.modelo} required />
              <Input label="Número de serie" value={form.serie} onChange={cambiar('serie')} error={errores.serie} required />
              <Input label="Fecha de ingreso" type="date" value={form.fechaIngreso} onChange={cambiar('fechaIngreso')} />
              {editandoId && (
                <>
                  <Input as="select" label="Estado" value={form.estado} onChange={cambiar('estado')}>
                    {ESTADOS_EQUIPO.map((s) => <option key={s}>{s}</option>)}
                  </Input>
                  <Input label="Responsable actual" value={form.responsable || '—'} readOnly />
                </>
              )}
            </div>
            <Input as="textarea" rows="3" label="Observaciones" value={form.obs} onChange={cambiar('obs')} placeholder="Accesorios, características, notas técnicas…" />
            {!editandoId && <p className="text-xs text-ink-muted">El equipo se registra como "Disponible"; pasa a "Asignado" al generar un acta de entrega.</p>}
            <div className="flex items-center gap-3 pt-4 border-t border-line">
              <Button variante="secundario" onClick={() => setForm(null)} className="flex-1">Cancelar</Button>
              <Button type="submit" className="flex-1">{editandoId ? 'Guardar cambios' : 'Registrar equipo'}</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Hoja de vida */}
      <Modal abierto={hojaDeVida !== null} titulo={hojaDeVida ? `Hoja de vida · ${codigoEquipo(hojaDeVida.id)}` : ''} onCerrar={() => setHojaDeVida(null)} ancho="max-w-2xl">
        {hojaDeVida && (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {[
                ['Equipo', `${hojaDeVida.tipo} · ${hojaDeVida.marca} ${hojaDeVida.modelo}`],
                ['Serie', hojaDeVida.serie],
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

            <section>
              <h3 className="text-sm font-bold uppercase tracking-wider text-brand-700 mb-3">Historial</h3>
              {historial.length === 0 ? (
                <p className="text-sm text-ink-soft">Este equipo aún no tiene actas ni órdenes de mantenimiento.</p>
              ) : (
                <ul className="divide-y divide-line border border-line rounded-xl">
                  {historial.map((h) => (
                    <li key={h.clave} className="px-4 py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{h.titulo}</p>
                        <p className="text-xs text-ink-soft truncate">{h.detalle} · {fmt(h.fecha)}</p>
                      </div>
                      {h.badge}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </Modal>

      <ConfirmModal
        abierto={porEliminar !== null}
        titulo="Eliminar equipo"
        mensaje={porEliminar ? `¿Eliminar ${codigoEquipo(porEliminar.id)} (${porEliminar.tipo} ${porEliminar.marca} ${porEliminar.modelo})? Esta acción no se puede deshacer.` : ''}
        textoConfirmar="Eliminar"
        onConfirmar={confirmarEliminar}
        onCancelar={() => setPorEliminar(null)}
      />
    </>
  );
}

// Al entrar se muestra un esqueleto de carga (igual que en el Dashboard) y luego el contenido.
export default function Equipos({ user }) {
  const cargando = useCarga();
  if (cargando) return <CargandoPagina />;
  return <EquiposContenido {...{ user }} />;
}
