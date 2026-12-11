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
// Las actas ya resueltas solo se consultan.
export default function ModalVerificarFirma({ acta, user, onCerrar, onCambio }) {
  const { notificar } = useToast();
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');

  if (!acta) return null;
  const codigo = codigoActa(acta.id);
  const estado = estadoFirma(acta);
  const puedeResolver = estado === 'por_verificar';

  const autorizar = async () => {
    const res = await verificarFirma(acta.id, user);
    if (res?.ok === false) return notificar(res.error, 'error');
    notificar(`Acta ${codigo} verificada y autorizada.`, 'exito');
    onCambio();
    onCerrar();
  };

  const rechazar = async (e) => {
    e.preventDefault();
    if (motivo.trim().length < 5) return setError('Explica brevemente por qué se rechaza (mínimo 5 letras).');
    const res = await rechazarFirma(acta.id, user, motivo);
    if (res?.ok === false) return setError(res.error);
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
              {acta.firmaOrigen === 'imagen' ? (
                <p>Recibida el {fmt(acta.fechaFirma)}. <strong>Imagen subida por el colaborador:</strong> no se puede saber si es suya, compárala con cuidado.</p>
              ) : (
                <p>Recibida el {fmt(acta.fechaFirma)}. Dibujada en vivo{acta.firmaEvidencia ? ` con ${{ touch: 'el dedo', pen: 'un lápiz', mouse: 'el mouse' }[acta.firmaEvidencia.puntero] ?? 'el dispositivo'} (${acta.firmaEvidencia.trazos} trazos, ${(acta.firmaEvidencia.duracionMs / 1000).toFixed(1)} s)` : ''}.</p>
              )}
              {acta.cedulaConfirmada && <p>El colaborador escribió su cédula y coincide con la del acta.</p>}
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
              Compara la firma con la de la cédula o con un documento firmado por el colaborador. Una imagen
              cualquiera no debe autorizarse: si dudas, rechaza y pide que firme de nuevo.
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

        {!puedeResolver && (
          <div className="flex justify-end"><Button variante="secundario" onClick={onCerrar}>Cerrar</Button></div>
        )}
      </div>
    </Modal>
  );
}
