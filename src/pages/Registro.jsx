import AuthCard from '../components/ui/AuthCard';
import { enfocarPrimerError } from '../utils/formularios';
import EscenaPalma from '../components/EscenaPalma';
import { useRacimoAutomatico } from '../hooks/useRacimo';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import CamposClave from '../components/CamposClave';
import { registrarUsuario, errorConfirmacion } from '../services/auth';
import { MODO_API } from '../services/api';
import { useToast } from '../hooks/useToast';
import { useFormulario } from '../hooks/useFormulario';

const VACIO = { nombre: '', cedula: '', cargo: '', clave: '', confirmar: '' };

export default function Registro({ onNavigate }) {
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
    const res = await registrarUsuario(form);
    if (!res.ok) {
      if (res.campo) setErrores({ [res.campo]: res.error });
      else notificar(res.error, 'error');
      return;
    }
    notificar(
      res.pendiente
        ? 'Solicitud enviada. El superadministrador debe aprobar tu cuenta antes de que puedas iniciar sesión.'
        : 'Usuario registrado. Ya puedes iniciar sesión con tu cédula.',
      'exito',
    );
    onNavigate('login');
  };

  return (
    <EscenaPalma estado={estadoRacimo} tamano="mediana">
      <AuthCard compacto titulo="Nuevo usuario" subtitulo="CuescoIT PALMA · Registro de personal"
        aviso={MODO_API ? 'Tu cuenta quedará pendiente hasta que el superadministrador la apruebe.' : undefined}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Nombre completo" value={form.nombre} onChange={cambiar('nombre')} error={errores.nombre} autoComplete="name" required />
          <Input label="Número de cédula" value={form.cedula} onChange={cambiar('cedula')} error={errores.cedula} inputMode="numeric" required />
          <Input label="Cargo o área" value={form.cargo} onChange={cambiar('cargo')} error={errores.cargo} required />
          <CamposClave form={form} errores={errores} cambiar={cambiar} />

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
