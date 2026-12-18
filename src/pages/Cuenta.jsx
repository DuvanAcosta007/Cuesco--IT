import { useState } from 'react';
import Page from '../components/ui/Page';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { actualizarCuenta, errorConfirmacion } from '../services/auth';
import { AYUDA_CLAVE } from '../utils/clave';
import { enfocarPrimerError } from '../utils/formularios';
import { useFormulario } from '../hooks/useFormulario';
import { useToast } from '../hooks/useToast';
import { ROLES } from '../utils/constants';

// Mi cuenta: cada persona cambia su propio nombre de usuario y su contraseña. Siempre se pide la contraseña actual.
export default function Cuenta({ user, onUsuario }) {
  const { notificar } = useToast();
  const [enviando, setEnviando] = useState(false);
  const acceso = useFormulario({ usuario: user.usuario, claveActual: '' });
  const clave = useFormulario({ claveActual: '', claveNueva: '', confirmar: '' });

  const guardar = async (e, formulario, cuerpo, mensaje, alTerminar) => {
    e.preventDefault();
    setEnviando(true);
    const res = await actualizarCuenta(cuerpo);
    setEnviando(false);
    if (!res.ok) {
      if (res.campo) formulario.setErrores({ [res.campo]: res.error });
      else notificar(res.error, 'error');
      enfocarPrimerError();
      return;
    }
    onUsuario(res.usuario);
    notificar(mensaje, 'exito');
    alTerminar(res.usuario);
  };

  const cambiarUsuario = (e) => {
    if (acceso.form.usuario.trim() === user.usuario) {
      acceso.setErrores({ usuario: 'Escribe un nombre de usuario distinto al actual.' });
      e.preventDefault();
      enfocarPrimerError();
      return;
    }
    guardar(e, acceso, { claveActual: acceso.form.claveActual, usuario: acceso.form.usuario }, 'Nombre de usuario actualizado.', (u) =>
      acceso.abrir({ usuario: u.usuario, claveActual: '' }),
    );
  };

  const cambiarClave = (e) => {
    const sinCoincidir = errorConfirmacion(clave.form.claveNueva, clave.form.confirmar);
    if (sinCoincidir) {
      e.preventDefault();
      clave.setErrores(sinCoincidir);
      enfocarPrimerError();
      return;
    }
    guardar(e, clave, { claveActual: clave.form.claveActual, claveNueva: clave.form.claveNueva }, 'Contraseña actualizada.', () =>
      clave.abrir({ claveActual: '', claveNueva: '', confirmar: '' }),
    );
  };

  return (
    <Page>
      {user.debeCambiarClave && (
        <div role="alert" className="rounded-xl border border-accent-300 bg-accent-50 p-4 text-sm text-brand-950">
          <p className="font-bold">Entraste con una contraseña temporal.</p>
          <p className="mt-1">Por seguridad, cámbiala ahora por una tuya en «Contraseña». En «Contraseña actual» escribe la temporal. Mientras no la cambies no podrás usar el resto del sistema.</p>
        </div>
      )}
      <PageHeader titulo="Mi cuenta" descripcion="Cambia tu nombre de usuario y tu contraseña. Por seguridad, siempre se pide la contraseña actual." />

      <Card viva={false}>
        <h2 className="text-lg font-bold text-ink mb-4">Mis datos</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div><dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">Nombre</dt><dd className="mt-1 text-ink">{user.nombre}</dd></div>
          <div><dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">Cédula</dt><dd className="mt-1 text-ink font-mono">{user.cedula ?? '—'}</dd></div>
          <div><dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">Rol</dt><dd className="mt-1 text-ink">{ROLES[user.rol] ?? user.rol}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-ink-muted">El nombre y la cédula los cambia el superadministrador. Con tu cédula también puedes iniciar sesión.</p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card viva={false}>
          <h2 className="text-lg font-bold text-ink mb-1">Nombre de usuario</h2>
          <p className="text-sm text-ink-soft mb-4">De 3 a 30 caracteres: letras, números, punto, guion o guion bajo, sin espacios.</p>
          <form onSubmit={cambiarUsuario} className="space-y-4" noValidate>
            <Input label="Nuevo nombre de usuario" value={acceso.form.usuario} onChange={acceso.cambiar('usuario')} error={acceso.errores.usuario} autoComplete="username" ayuda="Distingue mayúsculas y minúsculas: «Duvan» y «duvan» son usuarios distintos." required />
            <Input label="Contraseña actual" type="password" value={acceso.form.claveActual} onChange={acceso.cambiar('claveActual')} error={acceso.errores.claveActual} autoComplete="current-password" required />
            <Button type="submit" disabled={enviando}>Guardar usuario</Button>
          </form>
        </Card>

        <Card viva={false}>
          <h2 className="text-lg font-bold text-ink mb-1">Contraseña</h2>
          <p className="text-sm text-ink-soft mb-4">{AYUDA_CLAVE} Elige una que no uses en otros sitios.</p>
          <form onSubmit={cambiarClave} className="space-y-4" noValidate>
            <Input label="Contraseña actual" type="password" value={clave.form.claveActual} onChange={clave.cambiar('claveActual')} error={clave.errores.claveActual} autoComplete="current-password" required />
            <Input label="Nueva contraseña" type="password" value={clave.form.claveNueva} onChange={clave.cambiar('claveNueva')} error={clave.errores.claveNueva} autoComplete="new-password" required />
            <Input label="Confirmar nueva contraseña" type="password" value={clave.form.confirmar} onChange={clave.cambiar('confirmar')} error={clave.errores.confirmar} autoComplete="new-password" required />
            <Button type="submit" disabled={enviando}>Cambiar contraseña</Button>
          </form>
        </Card>
      </div>
    </Page>
  );
}
