import AuthCard from '../components/ui/AuthCard';
import { enfocarPrimerError } from '../utils/formularios';
import EscenaPalma from '../components/EscenaPalma';
import { useRacimoAutomatico } from '../hooks/useRacimo';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import CamposClave from '../components/CamposClave';
import { restablecerClave, errorConfirmacion } from '../services/auth';
import { MODO_API } from '../services/api';
import { useToast } from '../hooks/useToast';
import { useFormulario } from '../hooks/useFormulario';

const VACIO = { cedula: '', clave: '', confirmar: '', codigoIT: '' };

export default function ResetPassword({ onNavigate }) {
  const { form, errores, setErrores, cambiar } = useFormulario(VACIO);
  const { notificar } = useToast();
  const estadoRacimo = useRacimoAutomatico();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const sinCoincidir = errorConfirmacion(form.clave, form.confirmar);
    if (sinCoincidir) {
      setErrores(sinCoincidir);
      enfocarPrimerError();
      return;
    }
    const res = await restablecerClave(form.cedula, form.clave, form.codigoIT);
    if (!res.ok) {
      if (res.campo) setErrores({ [res.campo]: res.error });
      else notificar(res.error, 'error');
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
          {MODO_API && (
            <Input label="Código de acceso del área de IT" value={form.codigoIT} onChange={cambiar('codigoIT')} error={errores.codigoIT} autoComplete="off" required />
          )}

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
