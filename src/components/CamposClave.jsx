import Input from './ui/Input';
import { MIN_CLAVE } from '../services/auth';

// Contraseña + confirmación (Registro y Recuperar acceso).
//   form, errores y cambiar vienen de useFormulario; el formulario debe tener los campos clave y confirmar.
export default function CamposClave({ form, errores, cambiar, etiqueta = 'Contraseña de acceso' }) {
  return (
    <>
      <Input
        label={etiqueta}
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
    </>
  );
}
