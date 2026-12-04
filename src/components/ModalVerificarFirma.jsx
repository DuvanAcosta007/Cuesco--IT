import { useState } from 'react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Input from './ui/Input';
import Badge from './ui/Badge';
import { rechazarFirma, verificarFirma } from '../services/data';
import { ESTADOS_FIRMA, estadoFirma } from '../utils/firma';
import { codigoActa, fmt } from '../utils/helpers';
import { useToast } from '../hooks/useToast';

// El administrador de IT compara la firma recibida con la real y la autoriza o la rechaza (con motivo).
// Los demás usuarios, y las actas ya resueltas, solo la consultan.
export default function ModalVerificarFirma({ acta, user, onCerrar, onCambio }) {
  const { notificar } = useToast();
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');

  if (!acta) return null;
  const codigo = codigoActa(acta.id);
  const estado = estadoFirma(acta);
  const puedeResolver = user.rol === 'admin' && estado === 'por_verificar';

  const autorizar = () => {
    verificarFirma(acta.id, user);
    notificar(`Acta ${codigo} verificada y autorizada.`, 'exito');
    onCambio();
    onCerrar();
  };

  const rechazar = (e) => {
    e.preventDefault();
    if (motivo.trim().length < 5) return setError('Explica brevemente por qué se rechaza (mínimo 5 letras).');
    rechazarFirma(acta.id, user, motivo);
    notificar(`Firma del acta ${codigo} rechazada. Reenvía el enlace al colaborador.`, 'info');
    onCambio();
    onCerrar();
  };

  return (
    <Modal abierto titulo={`Firma del acta ${codigo}`} onCerrar={onCerrar} ancho="max-w-xl">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tono={ESTADOS_FIRMA[estado].tono}>{ESTADOS_FIRMA[estado].texto}</Badge>
          <p className="text-sm text-ink-soft">{acta.colaborador} · CC {acta.cedula}</p>
        </div>

        {acta.firma ? (
          <figure>
            <div className="bg-white border border-line rounded-xl p-3">
              <img src={acta.firma} alt={`Firma recibida de ${acta.colaborador}`} className="max-h-56 mx-auto" />
            </div>
            <figcaption className="text-xs text-ink-muted mt-2 space-y-0.5">
              <p>Recibida el {fmt(acta.fechaFirma)} · {acta.firmaOrigen === 'imagen' ? 'imagen subida por el colaborador' : 'dibujada con el dedo'}.</p>
              {acta.firmaHuella && <p className="font-mono break-all">Huella del acta (SHA-256): {acta.firmaHuella}</p>}
            </figcaption>
          </figure>
        ) : (
          <p className="text-sm text-ink-soft">Esta acta no tiene una firma digital guardada.</p>
        )}

        {estado === 'verificada' && acta.verificadaPor && (
          <p className="text-sm text-ink-soft">Verificada por <strong className="text-ink">{acta.verificadaPor}</strong> el {fmt(acta.fechaVerificacion)}.</p>
        )}

        {puedeResolver && !rechazando && (
          <>
            <p className="text-sm text-ink-soft rounded-lg bg-accent-50 border border-accent-200 text-accent-700 p-3">
              Compara la firma con la de la cédula o con un documento firmado por el colaborador. Una imagen cualquiera no
              debe autorizarse: si dudas, rechaza y pide que firme de nuevo.
            </p>
            <div className="flex flex-wrap justify-end gap-3">
              <Button variante="secundario" onClick={onCerrar}>Cerrar</Button>
              <Button variante="peligro" onClick={() => setRechazando(true)}>Rechazar firma</Button>
              <Button onClick={autorizar}>Verificar y autorizar</Button>
            </div>
          </>
        )}

        {puedeResolver && rechazando && (
          <form onSubmit={rechazar} className="space-y-3" noValidate>
            <Input
              as="textarea"
              rows="3"
              label="Motivo del rechazo (lo verá el colaborador)"
              value={motivo}
              onChange={(e) => { setMotivo(e.target.value); setError(''); }}
              error={error}
              placeholder="Ej.: la imagen no corresponde a tu firma, vuelve a firmar."
              required
            />
            <div className="flex justify-end gap-3">
              <Button variante="secundario" onClick={() => setRechazando(false)}>Volver</Button>
              <Button type="submit" variante="peligro">Confirmar rechazo</Button>
            </div>
          </form>
        )}

        {estado === 'por_verificar' && !puedeResolver && (
          <p className="text-sm text-ink-soft">Solo el administrador de IT puede verificar esta firma.</p>
        )}
        {!puedeResolver && (
          <div className="flex justify-end"><Button variante="secundario" onClick={onCerrar}>Cerrar</Button></div>
        )}
      </div>
    </Modal>
  );
}
