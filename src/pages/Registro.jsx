import { useState } from 'react';
import AuthCard from '../components/ui/AuthCard';
import EscenaPalma from '../components/EscenaPalma';
import { useRacimoAutomatico } from '../hooks/useRacimo';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { registrarUsuario, MIN_CLAVE } from '../services/auth';
import { useToast } from '../hooks/useToast';

const VACIO = { nombre: '', cedula: '', cargo: '', clave: '', confirmar: '' };

export default function Registro({ onNavigate }) {
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const { notificar } = useToast();
  const estadoRacimo = useRacimoAutomatico();

  const cambiar = (campo) => (e) => {
    setForm({ ...form, [campo]: e.target.value });
    setErrores({ ...errores, [campo]: undefined });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (form.clave !== form.confirmar) {
      setErrores({ confirmar: 'Las contraseñas no coinciden.' });
      return;
    }
    const res = registrarUsuario(form);
    if (!res.ok) {
      setErrores({ [res.campo]: res.error });
      return;
    }
    notificar('Usuario registrado. Ya puedes iniciar sesión con tu cédula.', 'exito');
    onNavigate('login');
  };

  return (
    <EscenaPalma estado={estadoRacimo} tamano="mediana">
      <AuthCard compacto titulo="Nuevo usuario" subtitulo="CuescoIT PALMA · Registro de personal">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Nombre completo" value={form.nombre} onChange={cambiar('nombre')} error={errores.nombre} autoComplete="name" required />
          <Input label="Número de cédula" value={form.cedula} onChange={cambiar('cedula')} error={errores.cedula} inputMode="numeric" required />
          <Input label="Cargo o área" value={form.cargo} onChange={cambiar('cargo')} error={errores.cargo} required />
          <Input
            label="Contraseña de acceso"
            type="password"
            value={form.clave}
            onChange={cambiar('clave')}
            error={errores.clave}
            autoComplete="new-password"
            placeholder={`Mínimo ${MIN_CLAVE} caracteres`}
            required
          />
          <Input
            label="Confirmar contraseña"
            type="password"
            value={form.confirmar}
            onChange={cambiar('confirmar')}
            error={errores.confirmar}
            autoComplete="new-password"
            required
          />

          <Button type="submit" className="w-full">
            Registrar cuenta
          </Button>
          <Button variante="fantasma" onClick={() => onNavigate('login')} className="w-full">
            &larr; Ya tengo cuenta, iniciar sesión
          </Button>
        </form>
      </AuthCard>
    </EscenaPalma>
  );
}
