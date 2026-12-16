import PalmaRacimo from './PalmaRacimo';

// Escena común de Login, Registro y Recuperar acceso: fondo verde con luces, la palma a la
// izquierda y el contenido (tarjeta o formulario) a la derecha. En celular, la palma va arriba.

// Luciérnagas decorativas (posiciones fijas para que no cambien en cada render)
const LUCES = [
  [8, 14], [18, 70], [27, 32], [35, 82], [44, 10], [52, 58], [61, 24], [70, 90],
  [78, 40], [86, 66], [93, 18], [12, 48], [58, 8], [90, 84],
];

// La palma se mide por la altura de la pantalla para aprovechar el espacio libre.
const ALTO_ESCRITORIO = 'md:w-auto md:max-w-full md:h-[clamp(28rem,calc(100vh-9rem),52rem)]';
const TAMANOS = {
  grande: `w-72 sm:w-80 h-auto ${ALTO_ESCRITORIO}`,
  // En formularios largos la palma es más pequeña en celular para no empujar el formulario
  mediana: `w-44 sm:w-52 h-auto ${ALTO_ESCRITORIO}`,
};

/**
 * estado: 'colgado' | 'cayendo' | 'revelado' (ver PalmaRacimo)
 * onTocarPalma: si se pasa y el estado es 'colgado', la palma es un botón
 */
export default function EscenaPalma({ estado, onTocarPalma, tamano = 'grande', children }) {
  const revelado = estado === 'revelado';
  const clasePalma = TAMANOS[tamano];

  return (
    <section className="relative overflow-hidden bg-linear-to-b from-brand-950 via-brand-900 to-brand-800">
      {/* Luces del fondo: el brillo ámbar se enciende cuando cae el racimo */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
        {LUCES.map(([x, y], i) => (
          <span
            key={i}
            className="absolute w-1 h-1 rounded-full bg-accent-200 opacity-40"
            style={{ left: `${x}%`, top: `${y}%` }}
          />
        ))}
        <div
          className="absolute inset-0 transition-opacity duration-1000"
          style={{
            opacity: revelado ? 1 : 0,
            background:
              'radial-gradient(55% 60% at 72% 50%, color-mix(in srgb, var(--color-accent-400) 26%, transparent), transparent 70%)',
          }}
        />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 py-6 md:py-8 grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center gap-4 md:gap-10">
        <div className="flex flex-col items-center min-w-0">
          {estado === 'colgado' && onTocarPalma ? (
            <button
              type="button"
              onClick={onTocarPalma}
              aria-label="Tocar la palma para que caiga el racimo y mostrar el inicio de sesión"
              className="group rounded-3xl cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-400"
            >
              <PalmaRacimo
                estado={estado}
                className={`${clasePalma} transition-transform duration-300 group-hover:scale-[1.03]`}
              />
            </button>
          ) : (
            <PalmaRacimo estado={estado} className={clasePalma} />
          )}
        </div>

        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
