import { useState } from 'react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Input from './ui/Input';

// El colaborador no borra: pide la eliminación con un motivo y el superadministrador la aprueba o la rechaza.
export default function SolicitarEliminacion({ abierto, entidad, nombre, onEnviar, onCancelar }) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cerrar = () => { setMotivo(''); setError(''); onCancelar(); };
  const enviar = async (e) => {
    e.preventDefault();
    if (motivo.trim().length < 5) { setError('Explica el motivo con un poco más de detalle.'); return; }
    setEnviando(true);
    const r = await onEnviar(motivo.trim());
    setEnviando(false);
    if (r.ok) { setMotivo(''); setError(''); } else setError(r.error);
  };

  return (
    <Modal abierto={abierto} titulo={entidad === 'equipo' ? 'Solicitar eliminar equipo' : 'Solicitar eliminar acta'} onCerrar={cerrar} ancho="max-w-md">
      <form onSubmit={enviar} noValidate className="space-y-4">
        <p className="text-sm text-ink leading-relaxed">Vas a pedir que se elimine <strong>{nombre}</strong>. No se borra todavía: el superadministrador debe aprobarlo.</p>
        <Input as="textarea" rows="3" label="Motivo" value={motivo} maxLength={300} onChange={(e) => { setMotivo(e.target.value); setError(''); }} error={error} placeholder="Ej.: se registró por error" />
        <div className="flex items-center gap-3 pt-4 border-t border-line">
          <Button variante="secundario" onClick={cerrar} className="flex-1">Cancelar</Button>
          <Button type="submit" disabled={enviando} className="flex-1">{enviando ? 'Enviando…' : 'Enviar solicitud'}</Button>
        </div>
      </form>
    </Modal>
  );
}
