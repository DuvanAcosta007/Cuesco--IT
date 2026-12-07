import { useEffect, useState } from 'react';
import Page from '../components/ui/Page';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { estadoFirma } from '../utils/firma';
import PageHeader from '../components/ui/PageHeader';
import Aparecer from '../components/ui/Aparecer';
import Badge from '../components/ui/Badge';
import Indicadores from '../components/ui/Indicadores';
import ListaActividad from '../components/ui/ListaActividad';
import ConCarga from '../components/ui/ConCarga';
import ConfirmModal from '../components/ui/ConfirmModal';
import { equipos, actas, ordenes, restablecerDemo, MODO_API } from '../services/data';
import { ESTADOS_EQUIPO, TONO_TIPO_ACTA } from '../utils/constants';
import { estadoDe } from '../utils/helpers';
import { itemActa, itemOrden, masRecientePrimero } from '../utils/actividad';
import { sesion } from '../utils/store';
import { esAdministrador, esSuperadmin, listarUsuarios } from '../services/usuarios';
import { useVisible } from '../hooks/useVisible';

// Barra de estado del inventario: se llena cuando llega a la pantalla
function BarraEstado({ porEstado, total }) {
  const [ref, visible] = useVisible({ umbral: 0.5 });
  return (
    <div ref={ref} className="flex h-3 rounded-full overflow-hidden bg-page border border-line" role="img" aria-label="Distribución de equipos por estado">
      {porEstado.map((p) => (
        <div key={p.estado} className={`${COLOR_ESTADO[p.estado]} ${visible ? 'barra-llena' : 'scale-x-0'}`} style={{ width: `${(p.total / total) * 100}%` }} />
      ))}
    </div>
  );
}

const COLOR_ESTADO = {
  Disponible: 'bg-brand-500',
  Asignado: 'bg-info-500',
  'En mantenimiento': 'bg-accent-500',
  'Dado de baja': 'bg-ink-muted',
};

const ACCESOS = [
  { ruta: 'equipos', icono: <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>, titulo: 'Equipos', texto: 'Inventario y hoja de vida de cada dispositivo de la planta.', color: 'text-info-700' },
  { ruta: 'actas', icono: <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></svg>, titulo: 'Gestión de actas', texto: 'Entrega, devolución o préstamo temporal de equipos.', color: 'text-brand-700' },
  { ruta: 'mantenimientos', icono: <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" /></svg>, titulo: 'Mantenimientos', texto: 'Órdenes de servicio preventivo y correctivo.', color: 'text-accent-700' },
];

function DashboardContenido({ user, onNavigate }) {
  const [confirmarReset, setConfirmarReset] = useState(false);
  const [solicitudes, setSolicitudes] = useState(null); // cuentas por aprobar (solo se pregunta al superadministrador)
  const veSolicitudes = MODO_API && esSuperadmin(user);
  useEffect(() => {
    if (!veSolicitudes) return;
    listarUsuarios().then((r) => r.ok && setSolicitudes(r.datos.filter((u) => u.estado === 'pendiente').length));
  }, [veSolicitudes]);

  const listaEquipos = equipos.listar();
  const listaActas = actas.listar();
  const listaOrdenes = ordenes.listar();

  const porEstado = ESTADOS_EQUIPO.map((estado) => ({
    estado,
    total: listaEquipos.filter((e) => e.estado === estado).length,
  }));
  const actasPendientes = listaActas.filter((a) => estadoFirma(a) !== 'verificada').length;
  const porVerificar = listaActas.filter((a) => estadoFirma(a) === 'por_verificar').length;
  // Cada tarjeta lleva a su sección; las de actas llegan con el filtro ya puesto.
  const ir = (ruta, filtroFirma) => () => {
    try { if (filtroFirma) sessionStorage.setItem('filtro-firma-actas', filtroFirma); } catch { /* sin almacenamiento: se abre sin filtro */ }
    onNavigate(ruta);
  };
  const ordenesAbiertas = listaOrdenes.filter((o) => estadoDe(o) !== 'Cerrada').length;

  const actividad = [
    ...listaActas.map((a) =>
      itemActa(a, { detalle: `${a.dispositivo} ${a.serie} · ${a.colaborador}`, badge: <Badge tono={TONO_TIPO_ACTA[a.tipo]}>Acta</Badge> }),
    ),
    ...listaOrdenes.map((o) => itemOrden(o, o.equipo)),
  ]
    .sort(masRecientePrimero)
    .slice(0, 6);

  const reiniciarDemo = () => {
    restablecerDemo();
    sesion.clear();
    window.location.hash = '#/login';
    window.location.reload();
  };

  return (
    <>
      <Page>
        <PageHeader
          titulo={<>Bienvenido, <span className="text-accent-400">{user.nombre}</span></>}
          descripcion={<>Panel de control de inventario y soporte técnico en <span className="text-white font-semibold">CuescoIT PALMA</span>.</>}
        />

        <Indicadores
          items={[
            { etiqueta: 'Equipos registrados', valor: listaEquipos.length, detalle: `${porEstado[0].total} disponibles`, acento: 'verde', onClick: ir('equipos') },
            { etiqueta: 'En mantenimiento', valor: porEstado[2].total, detalle: 'Fuera de servicio por ahora', acento: 'ambar', onClick: ir('mantenimientos') },
            { etiqueta: 'Actas por firmar', valor: actasPendientes, detalle: `${listaActas.length} actas en total`, acento: actasPendientes ? 'ambar' : 'verde', onClick: ir('actas', 'pendiente') },
            { etiqueta: 'Firmas por verificar', valor: porVerificar, detalle: porVerificar ? 'Esperan tu revisión' : 'Todo al día', acento: porVerificar ? 'azul' : 'verde', onClick: ir('actas', 'por_verificar') },
            ...(veSolicitudes && solicitudes !== null
              ? [{ etiqueta: 'Solicitudes de acceso', valor: solicitudes, detalle: solicitudes ? 'Cuentas por aprobar' : 'Sin pendientes', acento: solicitudes ? 'ambar' : 'verde', onClick: ir('usuarios') }]
              : []),
            { etiqueta: 'Órdenes abiertas', valor: ordenesAbiertas, detalle: `${listaOrdenes.length} órdenes en total`, acento: ordenesAbiertas ? 'rojo' : 'verde', onClick: ir('mantenimientos') },
          ]}
        />

        {listaEquipos.length > 0 && (
          <Card>
            <h2 className="text-lg font-bold text-ink mb-4">Estado del inventario</h2>
            <BarraEstado porEstado={porEstado} total={listaEquipos.length} />
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft">
              {porEstado.map((p) => (
                <li key={p.estado} className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${COLOR_ESTADO[p.estado]}`} />
                  {p.estado}: <strong className="text-ink">{p.total}</strong>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {ACCESOS.map((a, i) => (
            <Aparecer key={a.ruta} retraso={i} className="h-full">
            <button
              type="button"
              onClick={() => onNavigate(a.ruta)}
              className="tarjeta-viva group text-left h-full w-full bg-surface border border-line rounded-2xl p-6 flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-700 mb-4 group-hover:scale-110 transition-transform" aria-hidden="true">
                  {a.icono}
                </div>
                <h2 className="text-xl font-bold text-ink">{a.titulo}</h2>
                <p className="text-ink-soft text-sm mt-2 leading-relaxed">{a.texto}</p>
              </div>
              <span className={`mt-6 text-sm font-semibold ${a.color} group-hover:translate-x-1 transition-transform`}>Abrir &rarr;</span>
            </button>
            </Aparecer>
          ))}
        </section>

        <Card>
          <h2 className="text-lg font-bold text-ink mb-4">Actividad reciente</h2>
          {actividad.length === 0 ? (
            <p className="text-sm text-ink-soft">Aún no hay actividad registrada.</p>
          ) : (
            <ListaActividad items={actividad} fechaAparte />
          )}
        </Card>

        {esAdministrador(user) && !MODO_API && (
          <div className="text-center">
            <Button variante="fantasma" tamano="sm" onClick={() => setConfirmarReset(true)}>
              Restablecer datos de demostración
            </Button>
          </div>
        )}
      </Page>

      <ConfirmModal
        abierto={confirmarReset}
        titulo="Restablecer datos de demostración"
        mensaje="Se borrarán los equipos, actas, órdenes y usuarios creados en este navegador y se cargarán los datos de ejemplo. Tendrás que iniciar sesión de nuevo."
        textoConfirmar="Restablecer"
        onConfirmar={reiniciarDemo}
        onCancelar={() => setConfirmarReset(false)}
      />
    </>
  );
}

export default function Dashboard(props) {
  return (
    <ConCarga clave="dashboard" esqueleto={{ banner: true, indicadores: true, filtros: false, tarjetas: true }}>
      <DashboardContenido {...props} />
    </ConCarga>
  );
}
