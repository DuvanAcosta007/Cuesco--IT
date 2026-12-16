import { useState } from 'react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Input from './ui/Input';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Aviso de seguridad antes de borrar (solo lo ve el superadministrador). Lista lo que se perderá y, si hay datos
// que dependen del registro, pide escribir ELIMINAR para confirmar.
//   entidad: 'equipo' | 'acta' · nombre: texto que identifica el registro · impacto: respuesta de /impacto (o null mientras carga)
export default function ConfirmarEliminacion({ abierto, entidad, nombre, impacto, trabajando = false, onConfirmar, onCancelar }) {
  const [texto, setTexto] = useState('');

  const consecuencias = [];
  if (impacto) {
    if (entidad === 'equipo') {
      if (impacto.actas) consecuencias.push(`${plural(impacto.actas, 'acta', 'actas')} de este equipo${impacto.actasFirmadas ? ` (${plural(impacto.actasFirmadas, 'ya firmada y verificada', 'ya firmadas y verificadas')})` : ''}, con sus firmas`);
      if (impacto.ordenes) consecuencias.push(plural(impacto.ordenes, 'orden de mantenimiento', 'órdenes de mantenimiento'));
    } else if (impacto.firmada) {
      consecuencias.push('La firma ya verificada de este acta');
    }
    if (impacto.documentos) consecuencias.push(plural(impacto.documentos, 'documento cargado', 'documentos cargados'));
  }
  // Con datos que dependen del registro (o un acta firmada) se exige escribir ELIMINAR.
  const exigeTexto = consecuencias.length > 0;
  const habilitado = !trabajando && impacto && (!exigeTexto || texto.trim().toUpperCase() === 'ELIMINAR');

  const cerrar = () => { setTexto(''); onCancelar(); };
  const confirmar = () => { setTexto(''); onConfirmar(); };

  return (
    <Modal abierto={abierto} titulo={entidad === 'equipo' ? 'Eliminar equipo' : 'Eliminar acta'} onCerrar={cerrar} ancho="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-ink leading-relaxed">¿Seguro que quieres eliminar <strong>{nombre}</strong>?</p>

        {!impacto && <p role="status" className="text-sm text-ink-soft">Revisando qué se borraría…</p>}

        {impacto && consecuencias.length > 0 && (
          <div role="alert" className="rounded-lg border border-danger-200 bg-danger-50 p-4">
            <p className="text-sm font-semibold text-danger-700">También se borrará para siempre:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1 text-sm text-danger-700">
              {consecuencias.map((c) => <li key={c}>{c}</li>)}
            </ul>
            {entidad === 'equipo' && impacto.comoAccesorio > 0 && (
              <p className="text-xs text-danger-700 mt-3">Además, saldrá de la lista de accesorios de {plural(impacto.comoAccesorio, 'acta', 'actas')} de otros equipos (esas actas se conservan).</p>
            )}
          </div>
        )}

        {impacto && consecuencias.length === 0 && (
          <p className="text-sm text-ink-soft">No tiene actas, órdenes ni documentos asociados.</p>
        )}

        <p className="text-xs text-ink-muted">Esta acción no se puede deshacer. Quedará anotada en la bitácora.</p>

        {exigeTexto && (
          <Input label='Para confirmar, escribe "ELIMINAR"' value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
        )}
      </div>
      <div className="flex items-center gap-3 mt-6 pt-4 border-t border-line">
        <Button variante="secundario" onClick={cerrar} className="flex-1">Cancelar</Button>
        <Button variante="peligro" onClick={confirmar} disabled={!habilitado} className="flex-1">{trabajando ? 'Eliminando…' : 'Eliminar'}</Button>
      </div>
    </Modal>
  );
}
