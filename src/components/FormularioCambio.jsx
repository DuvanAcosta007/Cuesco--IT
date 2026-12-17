import { useState } from 'react';
import Input from './ui/Input';
import PieFormulario from './ui/PieFormulario';
import SelectorEquipo from './SelectorEquipo';
import { equipos, registrarCambio } from '../services/data';
import { actasConCambioPosible, accesoriosRetirables } from '../utils/cambios';
import { DESTINO_SUGERIDO, DESTINOS_RETIRADO, MOTIVOS_CAMBIO } from '../utils/constants';
import { enfocarPrimerError } from '../utils/formularios';
import { codigoActa, codigoEquipo, marcaModelo } from '../utils/helpers';
import { useToast } from '../hooks/useToast';

const VACIO = { actaOrigenId: '', retiradoId: '', nuevoId: '', motivo: '', destino: '', destinoManual: false, detalle: '' };

// Formulario del acta de "Cambio de accesorio": reemplaza un accesorio de un acta ya firmada.
// El motivo, el destino y el detalle son para la bitácora de IT: no salen en el acta que se imprime ni en el PDF.
export default function FormularioCambio({ user, cabecera, lista, onCancelar, onGuardado }) {
  const { notificar } = useToast();
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);

  const inventario = equipos.listar();
  const elegibles = actasConCambioPosible(lista, inventario);
  const origen = lista.find((a) => a.id === Number(form.actaOrigenId)) ?? null;
  const retirables = origen ? accesoriosRetirables(origen, lista, inventario) : [];
  const retirado = retirables.find((e) => e.id === Number(form.retiradoId)) ?? null;
  const disponibles = retirado ? inventario.filter((e) => e.tipo === retirado.tipo && e.estado === 'Disponible') : [];

  const poner = (campo, valor) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErrores((er) => ({ ...er, [campo]: undefined }));
  };

  const elegirActa = (e) => {
    const id = e.target.value;
    const acta = lista.find((a) => a.id === Number(id));
    const lasQueTiene = acta ? accesoriosRetirables(acta, lista, inventario) : [];
    // Si solo tiene un accesorio por cambiar, ya queda elegido.
    setForm((f) => ({ ...f, actaOrigenId: id, retiradoId: lasQueTiene.length === 1 ? String(lasQueTiene[0].id) : '', nuevoId: '' }));
    setErrores({});
  };

  const elegirMotivo = (e) => {
    const motivo = e.target.value;
    setForm((f) => ({ ...f, motivo, destino: f.destinoManual ? f.destino : DESTINO_SUGERIDO[motivo] ?? '' }));
    setErrores((er) => ({ ...er, motivo: undefined }));
  };

  const guardar = async (e) => {
    e.preventDefault();
    const nuevos = {};
    if (!form.actaOrigenId) nuevos.actaOrigenId = 'Selecciona el acta original.';
    if (!form.retiradoId) nuevos.retiradoId = 'Selecciona el accesorio que se retira.';
    if (!form.nuevoId) nuevos.nuevoId = 'Selecciona el accesorio nuevo.';
    if (!form.motivo) nuevos.motivo = 'Selecciona el motivo del cambio.';
    if (!form.destino) nuevos.destino = 'Indica qué pasa con el accesorio retirado.';
    if (Object.keys(nuevos).length) {
      setErrores(nuevos);
      enfocarPrimerError();
      return;
    }
    setGuardando(true);
    const res = await registrarCambio({
      actaOrigenId: Number(form.actaOrigenId), retiradoId: Number(form.retiradoId), nuevoId: Number(form.nuevoId),
      motivo: form.motivo, destino: form.destino, detalle: form.detalle,
    }, user);
    setGuardando(false);
    if (!res.ok) {
      if (res.campo && res.campo in VACIO) setErrores({ [res.campo]: res.error });
      else notificar(res.error, 'error');
      return;
    }
    notificar(`Acta ${codigoActa(res.acta.id)} guardada. Pulsa "Enviar a firmar" para mandársela al colaborador: debe firmarla para que el cambio quede vigente.`, 'exito');
    onGuardado();
  };

  return (
    <form onSubmit={guardar} className="space-y-6" noValidate>
      {cabecera}
      <p className="text-xs text-ink-soft -mt-2">Para reemplazar un accesorio de un acta ya firmada. El acta original no se modifica: el cambio queda en una acta nueva que el colaborador debe firmar.</p>

      <section>
        <h3 className="text-sm font-semibold text-accent-700 uppercase tracking-wider mb-3">1. Acta original y accesorio</h3>
        <Input
          as="select"
          label="Acta original (solo actas firmadas)"
          value={form.actaOrigenId}
          onChange={elegirActa}
          error={errores.actaOrigenId}
          todos={elegibles.length ? 'Selecciona el acta…' : 'No hay actas firmadas con accesorios por cambiar'}
          opciones={elegibles.map((a) => ({ valor: a.id, texto: `${codigoActa(a.id)} · ${a.colaborador} · ${a.dispositivo} ${a.modelo}${a.hostname ? ` (${a.hostname})` : ''}` }))}
        />
        <Input
          as="select"
          label="Accesorio que se retira"
          value={form.retiradoId}
          onChange={(e) => { poner('retiradoId', e.target.value); poner('nuevoId', ''); }}
          error={errores.retiradoId}
          disabled={!origen}
          ayuda="Solo aparecen los accesorios que esa persona tiene asignados desde esa acta."
          todos={origen ? 'Selecciona el accesorio…' : 'Primero elige el acta'}
          opciones={retirables.map((r) => ({ valor: r.id, texto: `${codigoEquipo(r.id)} · ${[r.tipo, marcaModelo(r)].filter(Boolean).join(' ')} (${r.serie})` }))}
          className="mt-4"
        />
        <div className="text-center text-xl text-brand-700 my-1" aria-hidden="true">↓</div>
        <SelectorEquipo
          label="Accesorio nuevo (disponibles del mismo tipo)"
          value={form.nuevoId}
          onChange={(e) => poner('nuevoId', e.target.value)}
          error={errores.nuevoId}
          disabled={!retirado}
          equipos={disponibles}
          detalle={(eq) => eq.serie}
          vacio={retirado ? `No hay ${retirado.tipo.toLowerCase()} disponibles. Regístralo primero en Equipos.` : 'Primero elige el accesorio que se retira'}
        />
      </section>

      <section>
        <h3 className="text-sm font-semibold text-accent-700 uppercase tracking-wider mb-1">2. Motivo y destino del accesorio retirado</h3>
        <p className="text-xs text-ink-soft mb-3"><strong>Son solo para tu bitácora:</strong> no salen en el PDF ni en la impresión del acta.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input as="select" label="Motivo del cambio" value={form.motivo} onChange={elegirMotivo} error={errores.motivo} todos="Selecciona el motivo…" opciones={MOTIVOS_CAMBIO} />
          <Input
            as="select"
            label="¿Qué pasa con el accesorio retirado?"
            value={form.destino}
            onChange={(e) => { setForm((f) => ({ ...f, destino: e.target.value, destinoManual: true })); setErrores((er) => ({ ...er, destino: undefined })); }}
            error={errores.destino}
            todos="Selecciona el destino…"
            opciones={DESTINOS_RETIRADO}
            ayuda={form.motivo && !form.destinoManual ? 'Sugerido según el motivo; puedes cambiarlo.' : undefined}
          />
        </div>
        <Input as="textarea" rows="2" label="Detalle (opcional)" value={form.detalle} onChange={(e) => poner('detalle', e.target.value)} placeholder="Ej.: las teclas le quedan duras; el teclado retirado está en buen estado." className="mt-4" />
      </section>

      {origen && (
        <section>
          <h3 className="text-sm font-semibold text-brand-700 uppercase tracking-wider mb-3">3. Colaborador</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Nombre completo" value={origen.colaborador} readOnly />
            <Input label="Número de cédula" value={origen.cedula} readOnly />
          </div>
          <p className="text-xs text-ink-soft mt-2">Se llenan solos con los datos del acta original.</p>
        </section>
      )}

      <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
        <strong>Firma obligatoria.</strong> El acta de cambio se envía a firmar al colaborador, como las demás. Hasta que firme y tú la verifiques, queda como «Pendiente».
      </p>

      <PieFormulario onCancelar={onCancelar} textoGuardar={guardando ? 'Guardando…' : 'Guardar y generar acta'} />
    </form>
  );
}
