import { useState } from 'react';
import AuthCard from '../components/ui/AuthCard';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { iniciarSesion } from '../services/auth';

export default function Login({ onNavigate, onLogin }) {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = iniciarSesion(usuario, clave);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onLogin(res.usuario);
  };

  return (
    <AuthCard
      titulo="Iniciar sesión"
      subtitulo="Control operativo e inventario técnico"
      aviso={<>Modo demostración · usuario <strong>admin</strong> · contraseña <strong>admin123</strong></>}
      pie={
        <p className="text-xs text-ink-soft">
          ¿No tienes cuenta de acceso?{' '}
          <button type="button" onClick={() => onNavigate('registro')} className="text-brand-700 font-semibold hover:underline ml-1">
            Crear nuevo usuario
          </button>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Usuario o cédula"
          value={usuario}
          onChange={(e) => { setUsuario(e.target.value); setError(''); }}
          autoComplete="username"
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
            <button type="button" onClick={() => onNavigate('reset-password')} className="text-xs text-brand-700 font-medium hover:underline">
              ¿Olvidaste tu contraseña?
            </button>
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={!usuario.trim() || !clave}>
          Iniciar sesión
        </Button>
      </form>
    </AuthCard>
  );
}
