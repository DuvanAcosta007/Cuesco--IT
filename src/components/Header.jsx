import { useState } from 'react';
import Logo from './Logo';
import Button from './ui/Button';
import { ROLES } from '../utils/constants';

const ENLACES_PUBLICOS = [{ ruta: 'home', texto: 'Inicio' }];

const ENLACES_INTERNOS = [
  { ruta: 'dashboard', texto: 'Dashboard' },
  { ruta: 'equipos', texto: 'Equipos' },
  { ruta: 'actas', texto: 'Actas' },
  { ruta: 'mantenimientos', texto: 'Mantenimientos' },
];

// Encabezado único de toda la aplicación (público e interno): mismo diseño en todas las páginas,
// solo cambian los enlaces y el bloque de usuario según haya sesión o no.
export default function Header({ currentRoute, user, onNavigate, onLogout, onAccesibilidad, accesibilidadAbierta }) {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const enlaces = user ? ENLACES_INTERNOS : ENLACES_PUBLICOS;

  const ir = (ruta) => {
    setMenuAbierto(false);
    onNavigate(ruta);
  };

  const claseEnlace = (ruta) =>
    `py-1 text-sm font-medium border-b-2 transition-colors ${
      currentRoute === ruta ? 'text-white border-accent-400' : 'text-brand-100 border-transparent hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-brand-800 text-white border-b-4 border-accent-400 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center gap-4">
        <button type="button" onClick={() => ir(user ? 'dashboard' : 'home')} aria-label="Ir al inicio" className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400">
          <Logo />
        </button>

        <nav aria-label="Principal" className="hidden md:flex items-center gap-7">
          {enlaces.map((e) => (
            <button key={e.ruta} type="button" onClick={() => ir(e.ruta)} aria-current={currentRoute === e.ruta ? 'page' : undefined} className={claseEnlace(e.ruta)}>
              {e.texto}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAccesibilidad}
            aria-label="Opciones de accesibilidad"
            aria-haspopup="dialog"
            aria-expanded={!!accesibilidadAbierta}
            title="Accesibilidad"
            className="p-1.5 rounded-lg text-brand-100 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="4.5" r="1.8" />
              <path d="M4.5 8.5l7.5 1.2 7.5-1.2M12 9.7V15m0 0l-3 5.5M12 15l3 5.5" />
            </svg>
          </button>
          {user ? (
            <>
              <div className="hidden sm:block text-right leading-tight">
                <p className="text-xs text-white font-semibold">{user.nombre}</p>
                <p className="text-[0.6875rem] text-brand-200">{ROLES[user.rol] ?? user.rol}</p>
              </div>
              <Button variante="claro" tamano="sm" onClick={onLogout}>
                Cerrar sesión
              </Button>
            </>
          ) : (
            <Button variante="acento" tamano="sm" onClick={() => ir('login')}>
              Iniciar sesión
            </Button>
          )}
          <button
            type="button"
            className="md:hidden text-brand-100 hover:text-white p-1"
            aria-label="Abrir menú"
            aria-expanded={menuAbierto}
            onClick={() => setMenuAbierto((v) => !v)}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </div>

      {menuAbierto && (
        <nav aria-label="Principal móvil" className="md:hidden border-t border-white/10 px-4 py-3 flex flex-col gap-3 items-start">
          {enlaces.map((e) => (
            <button key={e.ruta} type="button" onClick={() => ir(e.ruta)} aria-current={currentRoute === e.ruta ? 'page' : undefined} className={claseEnlace(e.ruta)}>
              {e.texto}
            </button>
          ))}
        </nav>
      )}
      {/* Progreso de lectura: se llena según se hace scroll (solo en navegadores que lo soportan) */}
      <div aria-hidden="true" className="barra-scroll absolute inset-x-0 -bottom-1 h-1 bg-white/90" />
    </header>
  );
}
