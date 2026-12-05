import { useId } from 'react';

// Campo de formulario reutilizable: input, select o textarea con etiqueta y mensaje de error.
//   <Input label="Nombre" value={v} onChange={...} error="Obligatorio" />
//   <Input as="select" label="Tipo" opciones={TIPOS} />                    (lista de textos)
//   <Input as="select" label="Firma" todos="Todas" opciones={[{ valor: 'a', texto: 'A' }]} />
//   <Input as="select" label="Tipo">{...<option>}</Input>                  (opciones a mano)
//   <Input as="textarea" rows="3" label="Observaciones" />
// opciones: lista de textos o de { valor, texto }. todos: texto de la opción vacía ("Todos", "Selecciona…").
function listaDeOpciones(opciones, todos) {
  return (
    <>
      {todos !== undefined && <option value="">{todos}</option>}
      {opciones.map((o) =>
        typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.valor} value={o.valor}>{o.texto}</option>,
      )}
    </>
  );
}

export default function Input({ label, error, as: Etiqueta = 'input', className = '', id, opciones, todos, children, ...props }) {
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
        {opciones ? listaDeOpciones(opciones, todos) : children}
      </Etiqueta>
      {error && (
        <p id={idError} className="mt-1 text-xs text-danger-700">
          {error}
        </p>
      )}
    </div>
  );
}
