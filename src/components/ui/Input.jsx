import { useId } from 'react';

// Campo de formulario reutilizable: input, select o textarea con etiqueta y mensaje de error.
//   <Input label="Nombre" value={v} onChange={...} error="Obligatorio" />
//   <Input as="select" label="Tipo">{opciones}</Input>
//   <Input as="textarea" rows="3" label="Observaciones" />
export default function Input({ label, error, as: Etiqueta = 'input', className = '', id, children, ...props }) {
  const idAuto = useId();
  const idCampo = id ?? idAuto;
  const idError = `${idCampo}-error`;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={idCampo} className="block text-xs font-bold uppercase tracking-wide text-ink-soft mb-1">
          {label}
        </label>
      )}
      <Etiqueta
        id={idCampo}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? idError : undefined}
        className={`w-full bg-surface border rounded-lg px-3.5 py-2.5 text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 read-only:bg-page read-only:text-ink-soft read-only:cursor-not-allowed ${
          error ? 'border-danger-600 focus:ring-danger-600' : 'border-line focus:border-brand-600 focus:ring-brand-500'
        }`}
        {...props}
      >
        {children}
      </Etiqueta>
      {error && (
        <p id={idError} className="mt-1 text-xs text-danger-700">
          {error}
        </p>
      )}
    </div>
  );
}
