import Logo from './Logo';

const MODULOS = [
  { ruta: 'dashboard', texto: 'Dashboard' },
  { ruta: 'equipos', texto: 'Equipos' },
  { ruta: 'actas', texto: 'Actas' },
  { ruta: 'mantenimientos', texto: 'Mantenimientos' },
];

// Pie de página único de toda la aplicación.
export default function Footer({ user, onNavigate }) {
  return (
    <footer className="bg-brand-950 text-brand-100 border-t-4 border-accent-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid gap-8 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-4 text-sm text-brand-200 leading-relaxed max-w-xs">
            Gestión de infraestructura tecnológica e inventario técnico de la planta.
          </p>
        </div>

        <nav aria-label="Módulos">
          <h2 className="text-xs font-bold uppercase tracking-wider text-accent-400 mb-3">Módulos</h2>
          {user ? (
            <ul className="space-y-2 text-sm">
              {MODULOS.map((m) => (
                <li key={m.ruta}>
                  <button type="button" onClick={() => onNavigate(m.ruta)} className="text-brand-100 hover:text-white hover:underline">
                    {m.texto}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-brand-200">Inicia sesión para acceder a los módulos.</p>
          )}
        </nav>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-accent-400 mb-3">Soporte</h2>
          <p className="text-sm text-brand-100">Área de Sistemas · CuescoIT PALMA</p>
          <p className="text-sm text-brand-200 mt-2">Acceso restringido a personal técnico autorizado.</p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-brand-200">
          <p>© {new Date().getFullYear()} CuescoIT PALMA · Uso interno reservado.</p>
          <p>Versión de demostración 1.0</p>
        </div>
      </div>
    </footer>
  );
}
