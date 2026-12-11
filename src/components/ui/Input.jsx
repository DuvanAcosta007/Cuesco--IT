import { useEffect, useId, useRef, useState } from 'react';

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

export default function Input({ label, error, ayuda, as: Etiqueta = 'input', className = '', id, opciones, todos, children, value, ...props }) {
  const idAuto = useId();
  const idCampo = id ?? idAuto;
  const idError = `${idCampo}-error`;
  const esClave = props.type === 'password';
  const [ver, setVer] = useState(false);

  // En las contraseñas el valor NO se pasa como atributo: React copiaría lo escrito al HTML (atributo value) y se vería
  // al inspeccionar la página. Se asigna como propiedad del campo, que no aparece en el HTML.
  const campo = useRef(null);
  useEffect(() => {
    if (esClave && campo.current && campo.current.value !== String(value ?? '')) campo.current.value = String(value ?? '');
  }, [esClave, value]);

  return (
    <div className={className}>
      {label && (
        <label htmlFor={idCampo} className="block text-xs font-bold uppercase tracking-wide text-ink-soft mb-1">
          {label}
        </label>
      )}
      <div className={esClave ? 'relative' : undefined}>
      <Etiqueta
        id={idCampo}
        ref={esClave ? campo : undefined}
        {...(esClave ? {} : { value })}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={[error && idError, ayuda && `${idCampo}-ayuda`].filter(Boolean).join(' ') || undefined}
        className={`w-full bg-surface border rounded-lg px-3.5 py-2.5 text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 read-only:bg-page read-only:text-ink-soft read-only:cursor-not-allowed ${
          error ? 'border-danger-600 focus:ring-danger-600' : 'border-line focus:border-brand-600 focus:ring-brand-500'
        } ${esClave ? 'pr-12' : ''}`}
        {...props}
        type={esClave && ver ? 'text' : props.type}
      >
        {opciones ? listaDeOpciones(opciones, todos) : children}
      </Etiqueta>
      {esClave && (
        <button
          type="button"
          onClick={() => setVer((v) => !v)}
          aria-pressed={ver}
          aria-label={ver ? 'Ocultar clave' : 'Mostrar clave'}
          title={ver ? 'Ocultar clave' : 'Mostrar clave'}
          className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 inline-flex items-center justify-center rounded-lg text-ink-soft hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {ver ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a13 13 0 0 1-2.6 3.3M6.4 7.5C4.4 8.9 3 10.8 2.5 12c1 2 4.5 6 9.5 6 1.5 0 2.8-.4 4-1" />
                <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
              </>
            ) : (
              <>
                <path d="M2.5 12C3.5 10 7 6 12 6s8.5 4 9.5 6c-1 2-4.5 6-9.5 6S3.5 14 2.5 12z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      )}
      </div>
      {ayuda && <p id={`${idCampo}-ayuda`} className="mt-1 text-xs text-ink-soft">{ayuda}</p>}
      {error && (
        <p id={idError} role="alert" className="mt-1 text-xs text-danger-700">
          {error}
        </p>
      )}
    </div>
  );
}
