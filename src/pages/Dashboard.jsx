import { useEffect, useState } from 'react';
import Page from '../components/ui/Page';
import Card from '../components/ui/Card';
import Stat from '../components/ui/Stat';
import Button from '../components/ui/Button';
import Aparecer from '../components/ui/Aparecer';
import Badge from '../components/ui/Badge';
import ConfirmModal from '../components/ui/ConfirmModal';
import { equipos, actas, ordenes, restablecerDemo } from '../services/data';
import { ESTADOS_EQUIPO, TONO_TIPO_ACTA, TONO_ESTADO_ORDEN } from '../utils/constants';
import { codigoActa, codigoOrden, fmt } from '../utils/helpers';
import { sesion } from '../utils/store';
import { reducirMovimiento } from '../hooks/useRacimo';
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

// Esqueleto que se muestra un instante mientras "cargan" los datos (más adelante, la API)
function CargandoDashboard() {
  return (
    <Page>
      <div role="status" aria-live="polite" className="space-y-6">
        <span className="sr-only">Cargando el panel…</span>
        <div className="esqueleto h-32 md:h-36 rounded-2xl!" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((n) => <div key={n} className="esqueleto h-28 rounded-2xl!" />)}
        </div>
        <div className="esqueleto h-28 rounded-2xl!" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[0, 1, 2].map((n) => <div key={n} className="esqueleto h-44 rounded-2xl!" />)}
        </div>
        <div className="esqueleto h-64 rounded-2xl!" />
      </div>
    </Page>
  );
}

const COLOR_ESTADO = {
  Disponible: 'bg-brand-500',
  Asignado: 'bg-info-500',
  'En mantenimiento': 'bg-accent-500',
  'Dado de baja': 'bg-ink-muted',
};

const ACCESOS = [
  { ruta: 'equipos', icono: '🖥️', titulo: 'Equipos', texto: 'Inventario y hoja de vida de cada dispositivo de la planta.', color: 'text-info-700' },
  { ruta: 'actas', icono: '📄', titulo: 'Gestión de actas', texto: 'Entrega, devolución o préstamo temporal de equipos.', color: 'text-brand-700' },
  { ruta: 'mantenimientos', icono: '🔧', titulo: 'Mantenimientos', texto: 'Órdenes de servicio preventivo y correctivo.', color: 'text-accent-700' },
];

export default function Dashboard({ user, onNavigate }) {
  const [confirmarReset, setConfirmarReset] = useState(false);
  const [cargando, setCargando] = useState(() => !reducirMovimiento());

  useEffect(() => {
    if (!cargando) return undefined;
    const t = setTimeout(() => setCargando(false), 1800);
    return () => clearTimeout(t);
  }, [cargando]);

  const listaEquipos = equipos.listar();
  const listaActas = actas.listar();
  const listaOrdenes = ordenes.listar();

  const porEstado = ESTADOS_EQUIPO.map((estado) => ({
    estado,
    total: listaEquipos.filter((e) => e.estado === estado).length,
  }));
  const actasPendientes = listaActas.filter((a) => !a.firmada).length;
  const ordenesAbiertas = listaOrdenes.filter((o) => (o.estado ?? 'Abierta') !== 'Cerrada').length;

  const actividad = [
    ...listaActas.map((a) => ({
      clave: `a${a.id}`,
      fecha: a.fecha,
      titulo: `${codigoActa(a.id)} · ${a.tipo}`,
      detalle: `${a.dispositivo} ${a.serie} · ${a.colaborador}`,
      badge: <Badge tono={TONO_TIPO_ACTA[a.tipo]}>Acta</Badge>,
    })),
    ...listaOrdenes.map((o) => ({
      clave: `o${o.id}`,
      fecha: o.fecha,
      titulo: `${codigoOrden(o.id)} · ${o.tipo}`,
      detalle: o.equipo,
      badge: <Badge tono={TONO_ESTADO_ORDEN[o.estado ?? 'Abierta']}>{o.estado ?? 'Abierta'}</Badge>,
    })),
  ]
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
    .slice(0, 6);

  const reiniciarDemo = () => {
    restablecerDemo();
    sesion.clear();
    window.location.hash = '#/login';
    window.location.reload();
  };

  if (cargando) return <CargandoDashboard />;

  return (
    <>
      <Page>
        <section className="tarjeta-viva bg-linear-to-r from-brand-900 to-brand-700 border border-brand-800 rounded-2xl p-6 md:p-8">
          <h1 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">
            Bienvenido, <span className="text-accent-400">{user.nombre}</span>
          </h1>
          <p className="text-brand-100 mt-2 text-sm md:text-base">
            Panel de control de inventario y soporte técnico en <span className="text-white font-semibold">CuescoIT PALMA</span>.
          </p>
        </section>

        <section aria-label="Indicadores" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Aparecer retraso={0}><Stat etiqueta="Equipos registrados" valor={listaEquipos.length} detalle={`${porEstado[0].total} disponibles`} acento="verde" /></Aparecer>
          <Aparecer retraso={1}><Stat etiqueta="En mantenimiento" valor={porEstado[2].total} detalle="Fuera de servicio por ahora" acento="ambar" /></Aparecer>
          <Aparecer retraso={2}><Stat etiqueta="Actas por firmar" valor={actasPendientes} detalle={`${listaActas.length} actas en total`} acento={actasPendientes ? 'ambar' : 'verde'} /></Aparecer>
          <Aparecer retraso={3}><Stat etiqueta="Órdenes abiertas" valor={ordenesAbiertas} detalle={`${listaOrdenes.length} órdenes en total`} acento={ordenesAbiertas ? 'rojo' : 'verde'} /></Aparecer>
        </section>

        {listaEquipos.length > 0 && (
          <Aparecer>
          <Card viva>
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
          </Aparecer>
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
                <div className="w-12 h-12 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-xl mb-4 group-hover:scale-110 transition-transform" aria-hidden="true">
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

        <Aparecer>
        <Card viva>
          <h2 className="text-lg font-bold text-ink mb-4">Actividad reciente</h2>
          {actividad.length === 0 ? (
            <p className="text-sm text-ink-soft">Aún no hay actividad registrada.</p>
          ) : (
            <ul className="divide-y divide-line">
              {actividad.map((a) => (
                <li key={a.clave} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{a.titulo}</p>
                    <p className="text-xs text-ink-soft truncate">{a.detalle}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-ink-muted hidden sm:inline">{fmt(a.fecha)}</span>
                    {a.badge}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        </Aparecer>

        {user.rol === 'admin' && (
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
