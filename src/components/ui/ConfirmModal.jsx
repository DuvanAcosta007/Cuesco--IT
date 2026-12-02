import Modal from './Modal';
import Button from './Button';

export default function ConfirmModal({ abierto, titulo, mensaje, textoConfirmar = 'Confirmar', onConfirmar, onCancelar }) {
  return (
    <Modal abierto={abierto} titulo={titulo} onCerrar={onCancelar} ancho="max-w-md">
      <p className="text-sm text-ink-soft leading-relaxed">{mensaje}</p>
      <div className="flex items-center gap-3 mt-6 pt-4 border-t border-line">
        <Button variante="secundario" onClick={onCancelar} className="flex-1">
          Cancelar
        </Button>
        <Button variante="peligro" onClick={onConfirmar} className="flex-1">
          {textoConfirmar}
        </Button>
      </div>
    </Modal>
  );
}
