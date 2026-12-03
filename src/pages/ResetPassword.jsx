import { useState } from 'react';
import AuthCard from '../components/ui/AuthCard';
import EscenaPalma from '../components/EscenaPalma';
import { useRacimoAutomatico } from '../hooks/useRacimo';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { restablecerClave, MIN_CLAVE } from '../services/auth';
import { useToast } from '../hooks/useToast';

export default function ResetPassword({ onNavigate }) {
  const [cedula, setCedula] = useState('');
  const [clave, setClave] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [errores, setErrores] = useState({});
  const { notificar } = useToast();
  const estadoRacimo = useRacimoAutomatico();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (clave !== confirmar) {
      setErrores({ confirmar: 'Las contraseñas no coinciden.' });
      return;
    }
    const res = restablecerClave(cedula, clave);
    if (!res.ok) {
      setErrores({ [res.campo]: res.error });
      return;
    }
    notificar('Contraseña actualizada. Inicia sesión con la nueva clave.', 'exito');
    onNavigate('login');
  };

  return (
    <EscenaPalma estado={estadoRacimo} tamano="mediana">
      <AuthCard compacto
        titulo="Recuperar acceso"
        subtitulo="CuescoIT PALMA · Soporte técnico"
        aviso="Modo demostración: en producción este paso se confirmará por correo o con el administrador."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Cédula registrada"
            value={cedula}
            onChange={(e) => { setCedula(e.target.value); setErrores({ ...errores, cedula: undefined }); }}
            error={errores.cedula}
            inputMode="numeric"
            required
          />
          <Input
            label="Nueva contraseña"
            type="password"
            value={clave}
            onChange={(e) => { setClave(e.target.value); setErrores({ ...errores, clave: undefined }); }}
            error={errores.clave}
            autoComplete="new-password"
            placeholder={`Mínimo ${MIN_CLAVE} caracteres`}
            required
          />
          <Input
            label="Confirmar contraseña"
            type="password"
            value={confirmar}
            onChange={(e) => { setConfirmar(e.target.value); setErrores({ ...errores, confirmar: undefined }); }}
            error={errores.confirmar}
            autoComplete="new-password"
            required
          />

          <Button type="submit" className="w-full">
            Actualizar contraseña
          </Button>
          <Button variante="fantasma" onClick={() => onNavigate('login')} className="w-full">
            &larr; Volver al login
          </Button>
        </form>
      </AuthCard>
    </EscenaPalma>
  );
}
