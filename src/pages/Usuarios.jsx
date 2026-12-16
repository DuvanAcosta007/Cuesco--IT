import { useCallback, useEffect, useState } from 'react';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import ConfirmModal from '../components/ui/ConfirmModal';
import TablaDatos, { Celda } from '../components/ui/TablaDatos';
import { listarUsuarios, resolverSolicitud } from '../services/usuarios';
import { MODO_API } from '../services/api';
import { useToast } from '../hooks/useToast';
import { fmt, fmtFecha } from '../utils/helpers';
import { ROLES } from '../utils/constants';

const TONO_ESTADO = { activo: 'verde', pendiente: 'ambar', rechazado: 'rojo' };
const TEXTO_ESTADO = { activo: 'Activa', pendiente: 'Pendiente', rechazado: 'Rechazada' };

// Solo la ve el superadministrador: aprueba o rechaza las cuentas nuevas. El resto del equipo tiene el mismo acceso al sistema.
export default function Usuarios() {
  const { notificar } = useToast();
  const [lista, setLista] = useState(null); // null = cargando
  const [error, setError] = useState('');
  const [porRechazar, setPorRechazar] = useState(null);
  const [trabajando, setTrabajando] = useState(null);

  const cargar = useCallback(async () => {
    const r = await listarUsuarios();
    if (r.ok) { setLista(r.datos); setError(''); } else setError(r.error);
  }, []);
  useEffect(() => {
    listarUsuarios().then((r) => {
      if (r.ok) setLista(r.datos);
      else setError(r.error);
    });
  }, []);

  const resolver = async (usuario, estado) => {
    setTrabajando(usuario.id);
    const r = await resolverSolicitud(usuario.id, estado);
    setTrabajando(null);
    setPorRechazar(null);
    if (!r.ok) { notificar(r.error, 'error'); return; }
    notificar(estado === 'activo' ? `Cuenta de ${usuario.nombre} aprobada. Ya puede iniciar sesión.` : `Solicitud de ${usuario.nombre} rechazada.`, 'exito');
    cargar();
  };

  const pendientes = (lista ?? []).filter((u) => u.estado === 'pendiente');
  const resto = (lista ?? []).filter((u) => u.estado !== 'pendiente');

  return (
    <>
      <Page>
        <PageHeader titulo="Solicitudes de acceso" descripcion="Aprueba o rechaza las cuentas nuevas. Quien no esté aprobado no puede entrar al sistema." />

        {error && <p role="alert" className="text-sm text-danger-700">{error}</p>}
        {!MODO_API && (
          <Card viva={false}>
            <p className="text-sm text-ink-soft">En modo demostración las cuentas nuevas se activan al instante. La aprobación funciona cuando la página está conectada al servidor.</p>
          </Card>
        )}

        <section aria-labelledby="titulo-pendientes">
          <h2 id="titulo-pendientes" className="text-xl font-bold text-ink mb-4">
            Por aprobar {lista && <span className="text-ink-soft font-semibold">({pendientes.length})</span>}
          </h2>
          {lista === null && !error ? (
            <p role="status" className="text-sm text-ink-soft">Cargando…</p>
          ) : pendientes.length === 0 ? (
            <Card viva={false} className="text-center text-sm text-ink-soft">No hay solicitudes pendientes.</Card>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pendientes.map((u) => (
                <li key={u.id}>
                  <Card className="h-full flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <h3 className="text-lg font-bold text-ink">{u.nombre}</h3>
                        <Badge tono="ambar">Pendiente</Badge>
                      </div>
                      <p className="text-sm text-ink-soft">Cédula <span className="font-mono text-ink">{u.cedula}</span></p>
                      {u.cargo && <p className="text-sm text-ink-soft">Cargo o área: <span className="text-ink">{u.cargo}</span></p>}
                      <p className="text-xs text-ink-muted mt-3">Solicitada {fmt(u.creadoEn)}</p>
                    </div>
                    <div className="flex gap-2 mt-5 pt-4 border-t border-line">
                      <Button className="flex-1" disabled={trabajando === u.id} onClick={() => resolver(u, 'activo')}>Aprobar</Button>
                      <Button variante="peligroSuave" className="flex-1" disabled={trabajando === u.id} onClick={() => setPorRechazar(u)}>Rechazar</Button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        {lista && resto.length > 0 && (
          <section aria-labelledby="titulo-equipo" className="mt-8">
            <h2 id="titulo-equipo" className="text-xl font-bold text-ink mb-4">Equipo de IT</h2>
            <TablaDatos
              titulo="Usuarios del sistema"
              columnas={['Nombre', 'Cédula', 'Cargo', 'Rol', 'Estado', 'Último acceso']}
              datos={resto}
              total={resto.length}
              unidad="usuarios"
              vacio="Aún no hay usuarios."
              renderFila={(u) => (
                <>
                  <Celda className="font-semibold text-ink">{u.nombre}</Celda>
                  <Celda className="font-mono">{u.cedula}</Celda>
                  <Celda>{u.cargo || '—'}</Celda>
                  <Celda>{ROLES[u.rol] ?? u.rol}</Celda>
                  <Celda><Badge tono={TONO_ESTADO[u.estado] ?? 'gris'}>{u.activo === false ? 'Desactivada' : TEXTO_ESTADO[u.estado] ?? u.estado}</Badge></Celda>
                  <Celda>{u.ultimoAcceso ? fmtFecha(u.ultimoAcceso) : '—'}</Celda>
                </>
              )}
            />
          </section>
        )}
      </Page>

      <ConfirmModal
        abierto={porRechazar !== null}
        titulo="Rechazar solicitud"
        mensaje={porRechazar ? `¿Rechazar la cuenta de ${porRechazar.nombre} (cédula ${porRechazar.cedula})? No podrá iniciar sesión.` : ''}
        textoConfirmar="Rechazar"
        onConfirmar={() => resolver(porRechazar, 'rechazado')}
        onCancelar={() => setPorRechazar(null)}
      />
    </>
  );
}
