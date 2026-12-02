import { useEffect, useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import ToastProvider from './components/ui/ToastProvider';
import Home from './pages/Home';
import Login from './pages/Login';
import Registro from './pages/Registro';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import Equipos from './pages/Equipos';
import Actas from './pages/Actas';
import Mantenimientos from './pages/Mantenimientos';
import { useRoute } from './hooks/useRoute';
import { sesion } from './utils/store';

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
};

// Decide a qué sección se puede entrar según haya o no sesión.
function resolverRuta(ruta, user) {
  if (!Object.hasOwn(RUTAS, ruta)) return user ? 'dashboard' : 'home';
  if (!user && !RUTAS[ruta].publica) return 'login';
  if (user && RUTAS[ruta].invitado) return 'dashboard';
  return ruta;
}

export default function App() {
  const [ruta, navegar] = useRoute();
  const [user, setUser] = useState(() => sesion.get());

  const destino = resolverRuta(ruta, user);
  const { Pagina, titulo } = RUTAS[destino];

  useEffect(() => {
    if (destino !== ruta) navegar(destino, { reemplazar: true });
  }, [destino, ruta, navegar]);

  useEffect(() => {
    document.title = `${titulo} · CuescoIT PALMA`;
    window.scrollTo(0, 0);
  }, [destino, titulo]);

  const iniciar = (usuario) => {
    sesion.set(usuario);
    setUser(usuario);
    navegar('dashboard');
  };

  const cerrar = () => {
    sesion.clear();
    setUser(null);
    navegar('home');
  };

  // Estructura única para todas las páginas: Header + contenido + Footer.
  return (
    <ToastProvider>
      <div className="min-h-screen flex flex-col bg-page text-ink">
        <Header currentRoute={destino} user={user} onNavigate={navegar} onLogout={cerrar} />
        <main className="flex-1">
          <Pagina user={user} onNavigate={navegar} onLogin={iniciar} />
        </main>
        <Footer user={user} onNavigate={navegar} />
      </div>
    </ToastProvider>
  );
}
