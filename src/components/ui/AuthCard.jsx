// Tarjeta común de Login, Registro y Recuperar acceso (título, aviso opcional, formulario y pie).
// compacto: sin márgenes propios, para colocarla dentro de otra escena (login animado).
export default function AuthCard({ titulo, subtitulo, aviso, pie, compacto = false, nivel = 1, children }) {
  const Titulo = nivel === 1 ? 'h1' : 'h2'; // en el login animado el h1 es «Bienvenido»
  return (
    <div className={compacto ? 'flex justify-center' : 'flex justify-center px-4 py-12 md:py-16'}>
      <div className="w-full max-w-md bg-surface border border-line rounded-2xl shadow-lg overflow-hidden">
        <div className="h-1.5 bg-linear-to-r from-brand-700 to-accent-400" />
        <div className="p-8">
          <div className="text-center mb-6">
            <Titulo className="text-2xl font-extrabold text-ink">{titulo}</Titulo>
            {subtitulo && <p className="text-sm text-ink-soft mt-1">{subtitulo}</p>}
            {aviso && (
              <div className="mt-4 bg-accent-50 border border-accent-200 text-accent-700 text-xs p-2.5 rounded-lg">{aviso}</div>
            )}
          </div>
          {children}
          {pie && <div className="mt-6 text-center border-t border-line pt-4 space-y-2">{pie}</div>}
        </div>
      </div>
    </div>
  );
}
