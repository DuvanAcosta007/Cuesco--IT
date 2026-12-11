import Button from './Button';

// Botones al final de un formulario en ventana: Cancelar + acción principal.
export default function PieFormulario({ onCancelar, textoGuardar }) {
  return (
    <div className="flex items-center gap-3 pt-4 border-t border-line">
      <Button variante="secundario" onClick={onCancelar} className="flex-1">
        Cancelar
      </Button>
      <Button type="submit" className="flex-1">
        {textoGuardar}
      </Button>
    </div>
  );
}
