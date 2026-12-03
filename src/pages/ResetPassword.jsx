import AuthCard from '../components/ui/AuthCard';
import EscenaPalma from '../components/EscenaPalma';
import { useRacimoAutomatico } from '../hooks/useRacimo';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import CamposClave from '../components/CamposClave';
import { restablecerClave, errorConfirmacion } from '../services/auth';
import { useToast } from '../hooks/useToast';
import { useFormulario } from '../hooks/useFormulario';

const VACIO = { cedula: '', clave: '', confirmar: '' };

export default function ResetPassword({ onNavigate }) {
  const { form, errores, setErrores, cambiar } = useFormulario(VACIO);
  const { notificar } = useToast();
  const estadoRacimo = useRacimoAutomatico();

  const handleSubmit = (e) => {
    e.preventDefault();
    const sinCoincidir = errorConfirmacion(form.clave, form.confirmar);
    if (sinCoincidir) {
      setErrores(sinCoincidir);
      return;
    }
    const res = restablecerClave(form.cedula, form.clave);
    if (!res.ok) {
      setErrores({ [res.campo]: res.error });
      return;
    }
    notificar('Contraseña actualizada. Inicia sesión con la nueva clave.', 'exito');
    onNavigate('login');
  };

  return (
    <EscenaPalma estado={estadoRacimo} tamano="mediana">
      <AuthCard compacto titulo="Recuperar acceso" subtitulo="CuescoIT PALMA · Soporte técnico">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Cédula registrada"
            value={form.cedula}
            onChange={cambiar('cedula')}
            error={errores.cedula}
            inputMode="numeric"
            required
          />
          <CamposClave form={form} errores={errores} cambiar={cambiar} etiqueta="Nueva contraseña" />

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
