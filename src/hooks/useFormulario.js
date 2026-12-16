import { useState } from 'react';

// Estado común de los formularios en ventana: valores, errores por campo y manejadores.
//   const { form, errores, abrir, cerrar, cambiar } = useFormulario();
//   <Input value={form.nombre} onChange={cambiar('nombre')} error={errores.nombre} />
// En ventanas, form === null significa "cerrada" (se abre con abrir(valores)).
// En páginas con el formulario siempre visible, se pasan los valores iniciales: useFormulario({ a: '', b: '' }).
export function useFormulario(inicial = null) {
  const [form, setForm] = useState(inicial);
  const [errores, setErrores] = useState({});

  const abrir = (valores) => {
    setErrores({});
    setForm(valores);
  };
  const cerrar = () => setForm(null);
  const cambiar = (campo) => (e) => {
    const valor = e.target.value;
    setForm((f) => ({ ...f, [campo]: valor }));
    setErrores((er) => ({ ...er, [campo]: undefined }));
  };

  return { form, setForm, errores, setErrores, abrir, cerrar, cambiar };
}
