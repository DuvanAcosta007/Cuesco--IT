import { useEffect, useRef, useState } from 'react';
import AuthCard from '../components/ui/AuthCard';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import EscenaPalma from '../components/EscenaPalma';
import { DURACION_CAIDA, reducirMovimiento } from '../hooks/useRacimo';
import { iniciarSesion } from '../services/auth';
import { enfocarPrimerError } from '../utils/formularios';

export default function Login({ onNavigate, onLogin }) {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [errorUsuario, setErrorUsuario] = useState('');
  // colgado → cayendo → revelado (con movimiento reducido se muestra el formulario directo)
  const [estado, setEstado] = useState(() => (reducirMovimiento() ? 'revelado' : 'colgado'));
  const temporizador = useRef(null);
  const formRef = useRef(null);
  const llevarFoco = useRef(false);

  useEffect(() => () => clearTimeout(temporizador.current), []);

  useEffect(() => {
    if (estado === 'revelado' && llevarFoco.current) {
      llevarFoco.current = false;
      formRef.current?.querySelector('input')?.focus({ preventScroll: true });
    }
  }, [estado]);

  const tocarPalma = () => {
    if (estado !== 'colgado') return;
    llevarFoco.current = true;
    setEstado('cayendo');
    temporizador.current = setTimeout(() => setEstado('revelado'), DURACION_CAIDA);
  };

  const [enviando, setEnviando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (enviando) return;
    if (!usuario.trim()) { setErrorUsuario('Escribe tu usuario o cédula.'); enfocarPrimerError(); return; }
    if (!clave) { setError('Escribe tu contraseña.'); enfocarPrimerError(); return; }
    setEnviando(true);
    const res = await iniciarSesion(usuario, clave);
    setEnviando(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onLogin(res.usuario);
  };

  const revelado = estado === 'revelado';
  const esperando = estado === 'colgado';

  return (
    <EscenaPalma estado={estado} onTocarPalma={tocarPalma}>
      {/* Mensaje inicial y formulario ocupan el mismo lugar: uno sale, el otro entra */}
      <div className="grid">
        <div
          inert={!esperando}
          className={`col-start-1 row-start-1 self-start md:self-center text-center md:text-left transition-all duration-700 ${
            esperando ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'
          }`}
        >
          <p className="text-accent-400 text-xs font-bold tracking-widest uppercase">CuescoIT PALMA</p>
          <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight mt-2">Bienvenido</h1>
          <p className="text-brand-100 mt-3 text-base md:text-lg">
            Control e inventario técnico de la planta.
          </p>
          {/* Solo un mensaje: lo que se toca es la palma */}
          <p className="mt-6 inline-flex items-center gap-2 text-accent-400 font-bold text-lg animate-pulse">
            <span aria-hidden="true" className="md:hidden">&uarr;</span>
            <span aria-hidden="true" className="hidden md:inline">&larr;</span>
            Toca la palma para ingresar
          </p>
          {/* Alternativa visible a tocar la palma: más clara para quien no lo descubre */}
          <div className="mt-4">
            <Button type="button" variante="acento" tamano="lg" onClick={tocarPalma}>
              Ingresar
            </Button>
          </div>
        </div>

        <div
          ref={formRef}
          inert={!revelado}
          className={`col-start-1 row-start-1 self-center transition-all duration-700 ${
            revelado ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-95 pointer-events-none'
          }`}
        >
          <AuthCard
            compacto
            nivel={2}
            titulo="Iniciar sesión"
            subtitulo="Control operativo e inventario técnico"
            pie={
              <p className="text-xs text-ink-soft">
                ¿No tienes cuenta de acceso?{' '}
                <button type="button" onClick={() => onNavigate('registro')} className="text-brand-700 font-semibold hover:underline ml-1 py-2 px-1 pointer-coarse:min-h-11">
                  Crear nuevo usuario
                </button>
              </p>
            }
          >
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="Usuario o cédula"
                value={usuario}
                onChange={(e) => { setUsuario(e.target.value); setError(''); setErrorUsuario(''); }}
                autoComplete="username"
                error={errorUsuario}
                required
              />

              <div>
                <Input
                  label="Contraseña"
                  type="password"
                  value={clave}
                  onChange={(e) => { setClave(e.target.value); setError(''); }}
                  autoComplete="current-password"
                  error={error}
                  required
                />
                <div className="mt-2 text-right">
                  <button type="button" onClick={() => onNavigate('reset-password')} className="text-xs text-brand-700 font-medium hover:underline py-2 px-1 pointer-coarse:min-h-11">
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={enviando}>
                Iniciar sesión
              </Button>
            </form>
          </AuthCard>
        </div>
      </div>

    <p className="sr-only" role="status">
      {revelado ? 'Formulario de inicio de sesión disponible.' : ''}
    </p>
    </EscenaPalma>
  );
}
