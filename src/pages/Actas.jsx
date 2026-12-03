import { useState } from 'react';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import { actas, equipos, firmarActa, registrarActa } from '../services/data';
import { AREAS, TIPOS_ACTA, TONO_TIPO_ACTA } from '../utils/constants';
import { codigoActa, codigoEquipo, coincide, exportarCSV, fmt } from '../utils/helpers';
import { imprimirActa } from '../utils/imprimirActa';
import { useToast } from '../hooks/useToast';
import { useCarga } from '../hooks/useCarga';
import CargandoPagina from '../components/ui/CargandoPagina';

const FORM_VACIO = { tipo: TIPOS_ACTA[0], equipoId: '', colaborador: '', cedula: '', area: AREAS[0], cargo: '', obs: '' };

function ActasContenido({ user, onNavigate }) {
  const { notificar } = useToast();
  const esAdmin = user.rol === 'admin';

  const [lista, setLista] = useState(() => actas.listar());
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroFirma, setFiltroFirma] = useState('');

  const [form, setForm] = useState(null);
  const [errores, setErrores] = useState({});
  const [porEliminar, setPorEliminar] = useState(null);

  const refrescar = () => setLista(actas.listar());

  const visibles = lista.filter(
    (a) =>
      (!filtroTipo || a.tipo === filtroTipo) &&
      (!filtroFirma || (filtroFirma === 'firmada') === Boolean(a.firmada)) &&
      coincide(busqueda, codigoActa(a.id), a.colaborador, a.cedula, a.serie, a.dispositivo, a.modelo),
  );

  // Entrega y préstamo salen de los equipos disponibles; la devolución, de los asignados.
  const equiposElegibles = form
    ? equipos.listar().filter((e) => e.estado === (form.tipo === 'Devolución' ? 'Asignado' : 'Disponible'))
    : [];

  const abrirNueva = () => {
    setErrores({});
    setForm(FORM_VACIO);
  };

  const cambiar = (campo) => (e) => {
    setForm({ ...form, [campo]: e.target.value });
    setErrores({ ...errores, [campo]: undefined });
  };

  const cambiarTipo = (e) => {
    setForm({ ...form, tipo: e.target.value, equipoId: '', colaborador: '' });
    setErrores({});
  };

  const elegirEquipo = (e) => {
    const equipoId = e.target.value;
    const equipo = equipos.obtener(Number(equipoId));
    setForm({
      ...form,
      equipoId,
      // En una devolución el colaborador es quien tiene el equipo asignado.
      colaborador: form.tipo === 'Devolución' && equipo ? equipo.responsable : form.colaborador,
    });
    setErrores({ ...errores, equipoId: undefined });
  };

  const guardar = (e) => {
    e.preventDefault();
    const nuevos = {};
    if (!form.equipoId) nuevos.equipoId = 'Selecciona un equipo.';
    if (form.colaborador.trim().length < 3) nuevos.colaborador = 'Escribe el nombre completo.';
    if (!/^\d{5,12}$/.test(form.cedula.trim())) nuevos.cedula = 'La cédula debe tener entre 5 y 12 dígitos.';
    if (!form.cargo.trim()) nuevos.cargo = 'Indica el cargo.';
    if (Object.keys(nuevos).length) {
      setErrores(nuevos);
      return;
    }

    const res = registrarActa({ ...form, equipoId: Number(form.equipoId) }, user);
    if (!res.ok) {
      notificar(res.error, 'error');
      return;
    }
    notificar(`Acta ${codigoActa(res.acta.id)} guardada. Queda pendiente de firma.`, 'exito');
    setForm(null);
    refrescar();
  };

  const firmar = (acta) => {
    firmarActa(acta.id);
    notificar(`Acta ${codigoActa(acta.id)} marcada como firmada.`, 'exito');
    refrescar();
  };

  const imprimir = (acta) => {
    if (!imprimirActa(acta)) notificar('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para este sitio.', 'error');
  };

  const confirmarEliminar = () => {
    actas.eliminar(porEliminar.id);
    notificar(`Acta ${codigoActa(porEliminar.id)} eliminada.`, 'exito');
    setPorEliminar(null);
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
      visibles.map((a) => ({ ...a, numero: codigoActa(a.id), fechaTxt: fmt(a.fecha), estadoFirma: a.firmada ? 'Firmada' : 'Pendiente' })),
    );

  return (
    <>
      <Page>
        <PageHeader titulo="Actas de equipos" descripcion="Entrega, devolución o préstamo temporal de equipos en planta.">
          <Button onClick={abrirNueva}>+ Nueva acta</Button>
          <Button variante="secundario" onClick={exportar} disabled={!visibles.length}>
            Exportar CSV
          </Button>
        </PageHeader>

        <Card className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5">
          <Input label="Buscar" type="search" placeholder="N.º de acta, colaborador, cédula, serie…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <Input as="select" label="Tipo" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
            <option value="">Todos</option>
            {TIPOS_ACTA.map((t) => <option key={t}>{t}</option>)}
          </Input>
          <Input as="select" label="Firma" value={filtroFirma} onChange={(e) => setFiltroFirma(e.target.value)}>
            <option value="">Todas</option>
            <option value="pendiente">Pendientes de firma</option>
            <option value="firmada">Firmadas</option>
          </Input>
        </Card>

        <Card viva={false} className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <caption className="sr-only">Historial de actas</caption>
              <thead className="bg-page text-xs uppercase tracking-wider text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3">Acta</th>
                  <th scope="col" className="px-4 py-3">Tipo</th>
                  <th scope="col" className="px-4 py-3">Colaborador</th>
                  <th scope="col" className="px-4 py-3">Equipo</th>
                  <th scope="col" className="px-4 py-3">Técnico</th>
                  <th scope="col" className="px-4 py-3">Firma</th>
                  <th scope="col" className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibles.map((a) => (
                  <tr key={a.id} className="hover:bg-page">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs text-ink">{codigoActa(a.id)}</p>
                      <p className="text-xs text-ink-muted">{fmt(a.fecha)}</p>
                    </td>
                    <td className="px-4 py-3"><Badge tono={TONO_TIPO_ACTA[a.tipo]}>{a.tipo}</Badge></td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{a.colaborador}</p>
                      <p className="text-xs text-ink-soft">CC {a.cedula} · {a.area}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-ink">{a.dispositivo} {a.modelo}</p>
                      <p className="text-xs font-mono text-ink-muted">{a.serie}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{a.tecnico}</td>
                    <td className="px-4 py-3">
                      <Badge tono={a.firmada ? 'verde' : 'ambar'}>{a.firmada ? 'Firmada' : 'Pendiente'}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {!a.firmada && <Button tamano="sm" onClick={() => firmar(a)}>Marcar firmada</Button>}
                        <Button variante="secundario" tamano="sm" onClick={() => imprimir(a)}>Imprimir</Button>
                        {esAdmin && <Button variante="peligro" tamano="sm" onClick={() => setPorEliminar(a)}>Eliminar</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visibles.length === 0 && (
            <p className="p-8 text-center text-sm text-ink-soft">
              {lista.length === 0 ? 'Aún no hay actas registradas.' : 'Ninguna acta coincide con la búsqueda.'}
            </p>
          )}
          <p className="px-4 py-3 text-xs text-ink-muted border-t border-line">
            Mostrando {visibles.length} de {lista.length} actas
          </p>
        </Card>
      </Page>

      <Modal abierto={form !== null} titulo="Nueva acta de equipos" onCerrar={() => setForm(null)} ancho="max-w-2xl">
        {form && (
          <form onSubmit={guardar} className="space-y-6" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input as="select" label="Tipo de acta" value={form.tipo} onChange={cambiarTipo}>
                {TIPOS_ACTA.map((t) => <option key={t}>{t}</option>)}
              </Input>
              <Input label="Técnico responsable" value={user.nombre} readOnly />
            </div>

            <section>
              <h3 className="text-sm font-semibold text-accent-700 uppercase tracking-wider mb-3">1. Equipo</h3>
              <Input as="select" label="Equipo del inventario" value={form.equipoId} onChange={elegirEquipo} error={errores.equipoId}>
                <option value="">
                  {equiposElegibles.length ? 'Selecciona un equipo…' : form.tipo === 'Devolución' ? 'No hay equipos asignados' : 'No hay equipos disponibles'}
                </option>
                {equiposElegibles.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {codigoEquipo(eq.id)} · {eq.tipo} {eq.marca} {eq.modelo} ({eq.serie})
                  </option>
                ))}
              </Input>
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
                <Input as="select" label="Área o dependencia" value={form.area} onChange={cambiar('area')}>
                  {AREAS.map((a) => <option key={a}>{a}</option>)}
                </Input>
                <Input label="Cargo" value={form.cargo} onChange={cambiar('cargo')} error={errores.cargo} required />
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

            <div className="flex items-center gap-3 pt-4 border-t border-line">
              <Button variante="secundario" onClick={() => setForm(null)}>Cancelar</Button>
              <Button type="submit" className="flex-1">Guardar y generar acta</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        abierto={porEliminar !== null}
        titulo="Eliminar acta"
        mensaje={porEliminar ? `¿Eliminar el acta ${codigoActa(porEliminar.id)} de ${porEliminar.colaborador}? Esta acción no se puede deshacer y no cambia el estado del equipo.` : ''}
        textoConfirmar="Eliminar"
        onConfirmar={confirmarEliminar}
        onCancelar={() => setPorEliminar(null)}
      />
    </>
  );
}

// Al entrar se muestra un esqueleto de carga (igual que en el Dashboard) y luego el contenido.
export default function Actas({ user, onNavigate }) {
  const cargando = useCarga();
  if (cargando) return <CargandoPagina />;
  return <ActasContenido {...{ user, onNavigate }} />;
}
