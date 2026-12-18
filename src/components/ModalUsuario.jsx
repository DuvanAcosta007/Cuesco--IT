import { useState } from 'react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Input from './ui/Input';
import CamposClave from './CamposClave';
import { editarUsuario, asignarClaveTemporal, eliminarUsuario } from '../services/usuarios';
import { errorConfirmacion } from '../services/auth';
import { MODO_API } from '../services/api';
import { useFormulario } from '../hooks/useFormulario';
import { enfocarPrimerError } from '../utils/formularios';
import { ROLES } from '../utils/constants';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const CAMPO_CODIGO = 'Para confirmar, escribe el código de acceso del área de IT';

// Las tres acciones sobre la cuenta de otra persona (solo el superadministrador): editar el perfil, darle una contraseña
// temporal y eliminar la cuenta. Todas piden el código de acceso del área de IT.
//   accion: 'editar' | 'clave' | 'eliminar' · usuario: la cuenta · impacto: lo que hizo (solo para eliminar)
export default function ModalUsuario({ accion, usuario, impacto, onCerrar, onHecho }) {
  const f = useFormulario(
    accion === 'editar'
      ? { nombre: usuario.nombre, cedula: usuario.cedula, cargo: usuario.cargo ?? '', usuario: usuario.usuario, rol: usuario.rol, codigo: '' }
      : { clave: '', confirmar: '', codigo: '' },
  );
  const [trabajando, setTrabajando] = useState(false);
  const [aviso, setAviso] = useState('');
  const pideCodigo = MODO_API;

  const enviar = async (e) => {
    e.preventDefault();
    const v = f.form;
    let r;
    if (accion === 'editar') {
      const cambios = {};
      for (const k of ['nombre', 'cedula', 'cargo', 'usuario', 'rol']) if (v[k].trim() !== (usuario[k] ?? '')) cambios[k] = v[k].trim();
      if (Object.keys(cambios).length === 0) { setAviso('No cambiaste ningún dato.'); return; }
      setTrabajando(true);
      r = await editarUsuario(usuario.id, cambios, v.codigo);
    } else if (accion === 'clave') {
      const sinCoincidir = errorConfirmacion(v.clave, v.confirmar);
      if (sinCoincidir) { f.setErrores(sinCoincidir); enfocarPrimerError(); return; }
      setTrabajando(true);
      r = await asignarClaveTemporal(usuario.id, v.clave, v.codigo);
    } else {
      setTrabajando(true);
      r = await eliminarUsuario(usuario.id, v.codigo);
    }
    setTrabajando(false);
    if (r.ok) { onHecho(); return; }
    if (r.campo) { f.setErrores({ [r.campo]: r.error }); enfocarPrimerError(); } else setAviso(r.error);
  };

  const campoCodigo = pideCodigo && (
    <Input type="password" label={CAMPO_CODIGO} value={f.form.codigo} onChange={(e) => { f.cambiar('codigo')(e); setAviso(''); }} error={f.errores.codigoIT} autoComplete="off" required />
  );
  const titulos = { editar: `Editar a ${usuario.nombre}`, clave: 'Contraseña temporal', eliminar: 'Eliminar cuenta' };
  const conRegistros = impacto && (impacto.actas || impacto.ordenes || impacto.documentos);
  const hayCodigo = !pideCodigo || f.form.codigo.trim().length > 0;

  return (
    <Modal abierto titulo={titulos[accion]} onCerrar={onCerrar} ancho="max-w-md">
      <form onSubmit={enviar} noValidate>
        <div className="space-y-4">
          {accion === 'editar' && (
            <>
              <Input label="Nombre completo" value={f.form.nombre} onChange={f.cambiar('nombre')} error={f.errores.nombre} required />
              <Input label="Cédula" value={f.form.cedula} onChange={f.cambiar('cedula')} error={f.errores.cedula} inputMode="numeric" required />
              <Input label="Cargo o área" value={f.form.cargo} onChange={f.cambiar('cargo')} error={f.errores.cargo} />
              <Input label="Nombre de usuario" value={f.form.usuario} onChange={f.cambiar('usuario')} error={f.errores.usuario} ayuda="Con él o con la cédula inicia sesión. Distingue mayúsculas y minúsculas." required />
              <Input as="select" label="Rol" value={f.form.rol} onChange={f.cambiar('rol')} error={f.errores.rol} opciones={Object.entries(ROLES).filter(([k]) => k !== 'tecnico').map(([valor, texto]) => ({ valor, texto }))} />
              {f.form.rol !== usuario.rol && (
                <p className="text-xs text-ink-soft">{f.form.rol === 'superadmin' ? 'Un superadministrador puede aprobar cuentas, editar y eliminar usuarios y borrar registros.' : 'Dejará de poder aprobar cuentas y administrar usuarios.'}</p>
              )}
            </>
          )}

          {accion === 'clave' && (
            <>
              <p className="text-sm text-ink-soft leading-relaxed">Escribe una contraseña temporal para <strong className="text-ink">{usuario.nombre}</strong> y entrégasela. Al entrar, el sistema le pedirá cambiarla por una suya.</p>
              <CamposClave form={f.form} errores={f.errores} cambiar={f.cambiar} etiqueta="Contraseña temporal" />
            </>
          )}

          {accion === 'eliminar' && (
            <>
              <p className="text-sm text-ink leading-relaxed">¿Eliminar la cuenta de <strong>{usuario.nombre}</strong> (cédula {usuario.cedula})? Ya no podrá iniciar sesión y no se puede deshacer.</p>
              {!impacto && pideCodigo && <p role="status" className="text-sm text-ink-soft">Revisando lo que hizo esta persona…</p>}
              <div role="note" className="rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
                <p className="font-semibold">No se borra nada de lo que cargó.</p>
                {conRegistros ? (
                  <p className="mt-1">Se conservan {[impacto.actas && plural(impacto.actas, 'acta', 'actas'), impacto.ordenes && plural(impacto.ordenes, 'orden', 'órdenes'), impacto.documentos && plural(impacto.documentos, 'documento', 'documentos')].filter(Boolean).join(', ')} a su nombre{impacto.movimientos ? ` y ${plural(impacto.movimientos, 'movimiento', 'movimientos')} de la bitácora` : ''}. Siguen mostrando su nombre; solo se pierde el vínculo con la cuenta.</p>
                ) : (
                  <p className="mt-1">Todo lo que haya hecho en el sistema sigue ahí, con su nombre.</p>
                )}
              </div>
              <p className="text-xs text-ink-muted">Quedará anotado en la bitácora.</p>
            </>
          )}

          {campoCodigo}
          {aviso && <p role="alert" className="text-sm text-danger-700">{aviso}</p>}
        </div>
        <div className="flex items-center gap-3 mt-6 pt-4 border-t border-line">
          <Button variante="secundario" onClick={onCerrar} className="flex-1">Cancelar</Button>
          <Button type="submit" variante={accion === 'eliminar' ? 'peligro' : 'primario'} disabled={trabajando || !hayCodigo || (accion === 'eliminar' && !impacto)} className="flex-1">
            {trabajando ? 'Guardando…' : { editar: 'Guardar cambios', clave: 'Asignar contraseña', eliminar: 'Eliminar cuenta' }[accion]}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
