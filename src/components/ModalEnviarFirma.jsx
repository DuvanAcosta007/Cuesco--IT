import { useEffect, useState } from 'react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Input from './ui/Input';
import { generarEnlaceFirma, guardarContacto } from '../services/data';
import { enlaceFirma, mensajeFirma, urlCorreo, urlWhatsApp } from '../utils/firma';
import { codigoActa } from '../utils/helpers';
import { useToast } from '../hooks/useToast';

// Entrega al colaborador el enlace de firma de su acta: por WhatsApp, por correo, copiándolo o abriéndolo
// en este mismo equipo (para firmar en persona en la tablet de IT).
export default function ModalEnviarFirma({ acta, onCerrar, onCambio }) {
  const { notificar } = useToast();
  const [celular, setCelular] = useState(acta?.celular ?? '');
  const [correo, setCorreo] = useState(acta?.correo ?? '');

  // El enlace se genera al abrir (si ya había uno vigente, se reutiliza).
  const [enlace, setEnlace] = useState('');
  const [cargando, setCargando] = useState(true);
  useEffect(() => {
    let vigente = true;
    Promise.resolve(acta ? generarEnlaceFirma(acta.id) : null).then((r) => {
      if (!vigente) return;
      setEnlace(r?.ok ? enlaceFirma(r.token) : '');
      setCargando(false);
    });
    return () => { vigente = false; };
  }, [acta]);

  if (!acta) return null;
  const codigo = codigoActa(acta.id);
  const texto = mensajeFirma(acta, codigo, enlace);

  const guardar = async () => {
    await guardarContacto(acta.id, { celular, correo });
    onCambio();
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      notificar('Enlace copiado.', 'exito');
    } catch {
      notificar('No se pudo copiar. Selecciona el enlace y cópialo a mano.', 'error');
    }
  };

  const porWhatsApp = () => {
    guardar();
    window.open(urlWhatsApp(celular, texto), '_blank', 'noopener');
  };

  const porCorreo = () => {
    guardar();
    window.location.href = urlCorreo(correo, `Firma del acta ${codigo} · Extractora El Estero`, texto);
  };

  return (
    <Modal abierto titulo={`Enviar ${codigo} a firmar`} onCerrar={onCerrar} ancho="max-w-xl">
      {cargando ? (
        <p className="text-ink-soft">Generando el enlace…</p>
      ) : !enlace ? (
        <p className="text-ink-soft">Esta acta ya no admite firma.</p>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-ink-soft">
            {acta.colaborador} solo verá su acta y el espacio para firmar. El enlace vence en 7 días y la firma queda
            <strong> por verificar</strong> hasta que el administrador la confirme.
          </p>

          <div>
            <label htmlFor="enlace-firma" className="block text-sm font-semibold text-ink mb-1">Enlace de firma</label>
            <div className="flex gap-2">
              <input id="enlace-firma" readOnly value={enlace} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 rounded-lg border border-line bg-page px-3 py-2 text-xs font-mono text-ink" />
              <Button variante="secundario" onClick={copiar}>Copiar</Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Celular (WhatsApp)" value={celular} onChange={(e) => setCelular(e.target.value)} inputMode="tel" placeholder="3001234567" />
            <Input label="Correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="nombre@empresa.com" />
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={porWhatsApp}>Enviar por WhatsApp</Button>
            <Button variante="secundario" onClick={porCorreo}>Enviar por correo</Button>
            <Button variante="fantasma" onClick={() => window.open(enlace, '_blank', 'noopener')}>Firmar en este equipo</Button>
          </div>
          <p className="text-xs text-ink-muted">
            WhatsApp y el correo se abren con el mensaje ya escrito; solo falta pulsar enviar. Más adelante el sistema podrá enviarlos solo.
          </p>
        </div>
      )}
    </Modal>
  );
}
