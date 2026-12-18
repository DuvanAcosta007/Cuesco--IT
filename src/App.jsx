import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import NoEncontrada from './pages/NoEncontrada';
import ToastProvider from './components/ui/ToastProvider';
import { cargadores } from './paginas';
import { useRoute } from './hooks/useRoute';
import PanelAccesibilidad from './components/PanelAccesibilidad';
import PantallaCarga from './components/PantallaCarga';
import { reducirMovimiento } from './hooks/useRacimo';
import { omitirProximaCarga } from './hooks/useCarga';
import { sesion } from './utils/store';
import { cuandoExpireSesion } from './services/api';
import { cerrarSesion } from './services/auth';

// Tiempo que dura la animación del logo al iniciar sesión (ms)
const DURACION_SPLASH = 4600;

// Cada página se carga bajo demanda; la pantalla de carga inicial las precarga todas (ver paginas.js).
const Home = lazy(cargadores.home);
const Login = lazy(cargadores.login);
const Registro = lazy(cargadores.registro);
const ResetPassword = lazy(cargadores['reset-password']);
const Dashboard = lazy(cargadores.dashboard);
const Equipos = lazy(cargadores.equipos);
const Actas = lazy(cargadores.actas);
const Mantenimientos = lazy(cargadores.mantenimientos);
const Usuarios = lazy(cargadores.usuarios);
const Eliminaciones = lazy(cargadores.eliminaciones);
const Cuenta = lazy(cargadores.cuenta);
const FirmarActa = lazy(cargadores.firmar);

// publica: visible sin sesión · invitado: solo para quien aún no inició sesión
const RUTAS = {
  home: { Pagina: Home, titulo: 'Control e inventario técnico', publica: true },
  login: { Pagina: Login, titulo: 'Iniciar sesión', publica: true, invitado: true },
  registro: { Pagina: Registro, titulo: 'Nuevo usuario', publica: true, invitado: true },
  'reset-password': { Pagina: ResetPassword, titulo: 'Recuperar acceso', publica: true, invitado: true },
  dashboard: { Pagina: Dashboard, titulo: 'Dashboard' },
  equipos: { Pagina: Equipos, titulo: 'Equipos' },
  actas: { Pagina: Actas, titulo: 'Actas' },
  mantenimientos: { Pagina: Mantenimientos, titulo: 'Mantenimientos' },
  usuarios: { Pagina: Usuarios, titulo: 'Usuarios y accesos', soloSuperadmin: true },
  eliminaciones: { Pagina: Eliminaciones, titulo: 'Eliminaciones' },
  cuenta: { Pagina: Cuenta, titulo: 'Mi cuenta' },
  'no-encontrada': { Pagina: NoEncontrada, titulo: 'Página no encontrada', publica: true },
  // Enlace que recibe el colaborador (#/firmar/<token>): pública y sin menú, solo ve su acta
  firmar: { Pagina: FirmarActa, titulo: 'Firma de acta', publica: true, aislada: true },
};

// Decide a qué sección se puede entrar según haya o no sesión.
function resolverRuta(ruta, user) {
  if (!Object.hasOwn(RUTAS, ruta)) return 'no-encontrada';
  if (!user && !RUTAS[ruta].publica) return 'login';
  if (user && RUTAS[ruta].invitado) return 'dashboard';
  if (RUTAS[ruta].soloSuperadmin && user?.rol !== 'superadmin') return 'dashboard';
  // Con una contraseña temporal, lo único que se puede hacer es cambiarla.
  if (user?.debeCambiarClave && !RUTAS[ruta].publica) return 'cuenta';
  return ruta;
}

export default function App() {
  const [rutaCompleta, navegar] = useRoute();
  const [ruta, ...resto] = rutaCompleta.split('/'); // "firmar/abc123" → ruta "firmar", parámetro "abc123"
  const parametro = resto.join('/');
  const [user, setUser] = useState(() => sesion.get());
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [splash, setSplash] = useState(null); // null | 'activo' | 'saliendo' (animación al iniciar sesión)
  const iniciando = useRef(false);
  const botonPanel = useRef(null);
  const contenido = useRef(null);

  // Si el servidor dice que la sesión venció, se vuelve al login sin dejar datos en pantalla.
  useEffect(() => {
    cuandoExpireSesion(() => {
      cerrarSesion();
      sesion.clear();
      setUser(null);
    });
    return () => cuandoExpireSesion(() => {});
  }, []);

  const destino = resolverRuta(ruta, user);
  const { Pagina, titulo, aislada } = RUTAS[destino];

  useEffect(() => {
    if (destino !== ruta && destino !== 'no-encontrada') navegar(destino, { reemplazar: true });
  }, [destino, ruta, navegar]);

  useEffect(() => {
    document.title = `${titulo} · CuescoIT PALMA`;
    window.scrollTo(0, 0);
  }, [destino, titulo]);

  // Al iniciar sesión se repite la animación del logo y, al terminar, se entra al panel.
  const iniciar = (usuario) => {
    if (iniciando.current) return;
    iniciando.current = true;
    setSplash('activo');
    setTimeout(() => {
      sesion.set(usuario);
      omitirProximaCarga();
      setUser(usuario);
      navegar('dashboard');
      setSplash('saliendo');
      setTimeout(() => {
        setSplash(null);
        iniciando.current = false;
      }, 450);
    }, reducirMovimiento() ? 400 : DURACION_SPLASH);
  };

  // Mi cuenta: el usuario cambió su nombre de usuario; se actualiza lo que se muestra y lo guardado en la sesión.
  const actualizarUsuario = (usuario) => {
    sesion.set(usuario);
    setUser(usuario);
  };

  const cerrar = () => {
    cerrarSesion();
    sesion.clear();
    setUser(null);
    navegar('home');
  };

  const alternarPanel = (e) => {
    botonPanel.current = e?.currentTarget ?? botonPanel.current;
    setPanelAbierto((v) => !v);
  };
  const cerrarPanel = () => {
    setPanelAbierto(false);
    botonPanel.current?.focus();
  };

  // La página de firma del colaborador va sola: sin menú, sin acceso al resto de la aplicación.
  if (aislada) {
    return (
      <ToastProvider>
        <main ref={contenido} tabIndex={-1} className="focus:outline-none bg-page text-ink">
          <Suspense fallback={null}>
            <Pagina key={parametro} parametro={parametro} />
          </Suspense>
        </main>
      </ToastProvider>
    );
  }

  // Estructura única para todas las páginas: Header + contenido + Footer.
  return (
    <ToastProvider>
      <div className="min-h-screen flex flex-col bg-page text-ink">
        {/* Primer elemento al navegar con teclado: salta el encabezado (no usa #ancla porque la ruta vive en el hash) */}
        <button
          type="button"
          onClick={() => contenido.current?.focus()}
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:bg-accent-400 focus:text-brand-950 focus:font-bold focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg"
        >
          Saltar al contenido
        </button>
        <Header currentRoute={destino} user={user} onNavigate={navegar} onLogout={cerrar} onAccesibilidad={alternarPanel} accesibilidadAbierta={panelAbierto} />
        <PanelAccesibilidad abierto={panelAbierto} onCerrar={cerrarPanel} />
        {splash && <PantallaCarga saliendo={splash === 'saliendo'} etiqueta="Iniciando sesión" />}
        <main ref={contenido} tabIndex={-1} className="flex-1 focus:outline-none">
          <Suspense fallback={null}>
            <Pagina user={user} onNavigate={navegar} onLogin={iniciar} onUsuario={actualizarUsuario} />
          </Suspense>
        </main>
        <Footer user={user} onNavigate={navegar} />
      </div>
    </ToastProvider>
  );
}
