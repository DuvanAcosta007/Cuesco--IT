import { useCallback, useEffect, useState } from 'react';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import ConfirmarEliminacion from '../components/ConfirmarEliminacion';
import { impactoEliminacion, listarEliminaciones, resolverEliminacion, retirarEliminacion } from '../services/data';
import { useToast } from '../hooks/useToast';
import { fmt } from '../utils/helpers';

const TONO = { pendiente: 'ambar', aprobada: 'verde', rechazada: 'rojo', anulada: 'gris' };
const TEXTO = { pendiente: 'Pendiente', aprobada: 'Aprobada', rechazada: 'Rechazada', anulada: 'Anulada' };

// Solicitudes para eliminar equipos y actas. El superadministrador las aprueba (se borra de verdad) o las rechaza;
// el colaborador ve el estado de las suyas y puede retirarlas mientras estén pendientes.
export default function Eliminaciones({ user }) {
  const { notificar } = useToast();
  const esSuper = user?.rol === 'superadmin';
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [aprobar, setAprobar] = useState(null); // { solicitud, impacto }
  const [rechazar, setRechazar] = useState(null);
  const [nota, setNota] = useState('');
  const [trabajando, setTrabajando] = useState(false);

  const cargar = useCallback(async () => {
    const r = await listarEliminaciones();
    if (r.ok) { setLista(r.datos); setError(''); } else setError(r.error);
  }, []);
  useEffect(() => {
    listarEliminaciones().then((r) => {
      if (r.ok) setLista(r.datos);
      else setError(r.error);
    });
  }, []);

  const abrirAprobar = async (s) => {
    setAprobar({ solicitud: s, impacto: null });
    const r = await impactoEliminacion(s.entidad, s.entidadId);
    setAprobar({ solicitud: s, impacto: r.ok ? r.impacto : { actas: 0, ordenes: 0, documentos: 0 } });
  };

  const confirmarAprobar = async (codigoIT) => {
    const r = await resolverEliminacion(aprobar.solicitud.id, 'aprobar', '', codigoIT);
    if (!r.ok) return r; // código incorrecto u otro error: el aviso sigue abierto y lo muestra
    setAprobar(null);
    notificar('Solicitud aprobada: el registro fue eliminado.', 'exito');
    cargar();
    return r;
  };

  const confirmarRechazar = async () => {
    setTrabajando(true);
    const r = await resolverEliminacion(rechazar.id, 'rechazar', nota.trim());
    setTrabajando(false);
    setRechazar(null);
    setNota('');
    if (r.ok) notificar('Solicitud rechazada. El registro se conserva.', 'exito');
    else notificar(r.error, 'error');
    cargar();
  };

  const retirar = async (s) => {
    const r = await retirarEliminacion(s.id);
    if (r.ok) notificar('Solicitud retirada.', 'exito');
    else notificar(r.error, 'error');
    cargar();
  };

  const pendientes = (lista ?? []).filter((s) => s.estado === 'pendiente');
  const resueltas = (lista ?? []).filter((s) => s.estado !== 'pendiente');

  return (
    <Page>
      <PageHeader
        titulo="Eliminaciones"
        descripcion={esSuper ? 'Solicitudes de tu equipo para eliminar equipos y actas. Tú decides.' : 'Estado de tus solicitudes para eliminar equipos y actas.'}
      />

      {error && <p role="alert" className="text-sm text-danger-700 mb-4">{error}</p>}

      <section aria-labelledby="titulo-pend">
        <h2 id="titulo-pend" className="text-xl font-bold text-ink mb-4">
          Pendientes {lista && <span className="text-ink-soft font-semibold">({pendientes.length})</span>}
        </h2>
        {lista === null && !error ? (
          <p role="status" className="text-sm text-ink-soft">Cargando…</p>
        ) : pendientes.length === 0 ? (
          <Card viva={false} className="text-center text-sm text-ink-soft">No hay solicitudes pendientes.</Card>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pendientes.map((s) => (
              <li key={s.id}>
                <Card className="h-full flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <h3 className="text-lg font-bold text-ink">{s.descripcion}</h3>
                      <Badge tono="ambar">Pendiente</Badge>
                    </div>
                    <p className="text-sm text-ink-soft">Quiere eliminar un <strong>{s.entidad}</strong></p>
                    <p className="text-sm text-ink mt-2">“{s.motivo}”</p>
                    <p className="text-xs text-ink-muted mt-3">Pedida por {s.solicitadoPor} · {fmt(s.solicitadoEn)}</p>
                  </div>
                  <div className="flex gap-2 mt-5 pt-4 border-t border-line">
                    {esSuper ? (
                      <>
                        <Button variante="peligro" className="flex-1" onClick={() => abrirAprobar(s)}>Aprobar y eliminar</Button>
                        <Button variante="secundario" className="flex-1" onClick={() => { setNota(''); setRechazar(s); }}>Rechazar</Button>
                      </>
                    ) : (
                      <Button variante="secundario" className="flex-1" onClick={() => retirar(s)}>Retirar solicitud</Button>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {resueltas.length > 0 && (
        <section aria-labelledby="titulo-res" className="mt-8">
          <h2 id="titulo-res" className="text-xl font-bold text-ink mb-4">Historial</h2>
          <ul className="space-y-3">
            {resueltas.map((s) => (
              <li key={s.id}>
                <Card viva={false} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">{s.descripcion}</p>
                    <p className="text-xs text-ink-muted">
                      Pedida por {s.solicitadoPor} · {fmt(s.solicitadoEn)}
                      {s.resueltoPor && ` · Resuelta por ${s.resueltoPor} · ${fmt(s.resueltoEn)}`}
                    </p>
                    {s.nota && <p className="text-sm text-ink-soft mt-1">Nota: {s.nota}</p>}
                  </div>
                  <Badge tono={TONO[s.estado]}>{TEXTO[s.estado]}</Badge>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmarEliminacion
        abierto={aprobar !== null}
        entidad={aprobar?.solicitud.entidad}
        nombre={aprobar?.solicitud.descripcion}
        impacto={aprobar?.impacto ?? null}
        onConfirmar={confirmarAprobar}
        onCancelar={() => setAprobar(null)}
      />

      <Modal abierto={rechazar !== null} titulo="Rechazar solicitud" onCerrar={() => setRechazar(null)} ancho="max-w-md">
        <div className="space-y-4">
          <p className="text-sm text-ink">Se conserva <strong>{rechazar?.descripcion}</strong>. Si quieres, deja una nota para quien lo pidió.</p>
          <Input as="textarea" rows="3" label="Nota (opcional)" value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} />
        </div>
        <div className="flex items-center gap-3 mt-6 pt-4 border-t border-line">
          <Button variante="secundario" className="flex-1" onClick={() => setRechazar(null)}>Cancelar</Button>
          <Button className="flex-1" disabled={trabajando} onClick={confirmarRechazar}>Rechazar</Button>
        </div>
      </Modal>
    </Page>
  );
}
