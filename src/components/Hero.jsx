import Button from './ui/Button';
import logoEstero from '../assets/logo-estero.webp';

export default function Hero({ user, onNavigate }) {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-150 flex flex-col justify-center py-16">
      <div className="max-w-140">
        {/* La pantalla de carga inicial termina aquí: el logo se acomoda en este lugar (ver index.html) */}
        <img
          id="logo-hero"
          src={logoEstero}
          width="463"
          height="140"
          alt="Extractora El Estero. Transformando el campo en energía"
          className="w-64 sm:w-80 h-auto mb-8"
        />

        <span className="inline-block px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand-800 bg-brand-100 border border-brand-200 rounded-md mb-4">
          CuescoIT PALMA
        </span>

        <h1 className="text-3xl sm:text-5xl font-extrabold text-ink tracking-tight leading-tight">
          Control técnico e <span className="text-brand-700">inventario de equipos</span> en planta.
        </h1>

        <p className="mt-4 text-base sm:text-lg text-ink-soft leading-relaxed">
          Plataforma interna para la gestión unificada de actas de entrega, seguimiento de mantenimiento e infraestructura tecnológica de la extractora.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row gap-4">
          <Button tamano="lg" onClick={() => onNavigate(user ? 'dashboard' : 'login')}>
            {user ? 'Ir al panel' : 'Iniciar sesión'}
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </Button>

          {/* Botón y no <a href="#..."> porque la ruta de la app usa el hash de la URL */}
          <Button
            variante="secundario"
            tamano="lg"
            onClick={() => document.getElementById('funciones')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Ver capacidades
          </Button>
        </div>

        <p className="mt-6 text-xs text-ink-soft border-l-2 border-brand-700 pl-3">
          Acceso restringido únicamente a personal técnico autorizado de la planta.
        </p>
      </div>
    </section>
  );
}
