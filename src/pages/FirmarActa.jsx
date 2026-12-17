import { useEffect, useRef, useState } from 'react';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import LogoAnimado from '../components/ui/LogoAnimado';
import LienzoFirma from '../components/LienzoFirma';
import { abrirConCedula, estadoEnlace, firmarConToken } from '../services/data';
import { huellaActa, procesarImagenFirma } from '../utils/firma';
import { codigoActa, fmt, textoAccesorio } from '../utils/helpers';

const Dato = ({ k, v }) => (
  <div className="py-2.5 flex flex-col sm:flex-row sm:gap-4 border-b border-line last:border-0">
    <dt className="sm:w-40 shrink-0 text-xs font-semibold uppercase tracking-wider text-ink-muted">{k}</dt>
    <dd className="text-ink">{v || '—'}</dd>
  </div>
);

const Aviso = ({ tono = 'ambar', titulo, principal = false, children }) => {
  const Titulo = principal ? 'h1' : 'p';
  const clases = {
    ambar: 'bg-accent-50 border-accent-200 text-accent-700',
    azul: 'bg-info-50 border-info-200 text-info-700',
    verde: 'bg-brand-50 border-brand-200 text-brand-800',
    rojo: 'bg-danger-50 border-danger-200 text-danger-700',
  }[tono];
  return (
    <div role="status" className={`rounded-xl border p-4 ${clases}`}>
      <Titulo className="font-bold">{titulo}</Titulo>
      <div className="text-sm mt-1 space-y-1">{children}</div>
    </div>
  );
};

// Página pública a la que llega el colaborador desde el enlace (#/firmar/<token>). Solo ve su acta y la firma.
export default function FirmarActa({ parametro: token }) {
  // Antes de la cédula solo se sabe si el enlace sirve; el acta se carga al escribirla bien.
  const [enlace, setEnlace] = useState('cargando'); // 'cargando' | 'cedula' | 'invalido' | 'vencido' | 'bloqueado'
  const [resultado, setResultado] = useState(null); // { estado, acta } una vez abierta
  const [cedula, setCedula] = useState('');
  const [errorCedula, setErrorCedula] = useState('');
  const estado = resultado?.estado;
  const acta = resultado?.acta;

  const [modo, setModo] = useState('dibujar'); // 'dibujar' | 'imagen'
  const lienzo = useRef(null);
  const [trazado, setTrazado] = useState(false);
  const [imagen, setImagen] = useState(null);
  const [acepto, setAcepto] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    Promise.resolve(estadoEnlace(token)).then((e) => vigente && setEnlace(e));
    return () => { vigente = false; };
  }, [token]);

  const abrir = async (e) => {
    e.preventDefault();
    setErrorCedula('');
    if (!/^\d{5,12}$/.test(cedula.replace(/\D/g, ''))) return setErrorCedula('La cédula debe tener entre 5 y 12 dígitos (solo números).');
    setEnviando(true);
    const res = await abrirConCedula(token, cedula);
    setEnviando(false);
    if (res.ok) return setResultado({ estado: res.estado, acta: res.acta });
    if (res.bloqueado) return setEnlace('bloqueado');
    setErrorCedula(res.error);
  };

  const subirImagen = async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    try {
      setImagen(await procesarImagenFirma(archivo));
      setError('');
    } catch (err) {
      setImagen(null);
      setError(err.message);
    }
    e.target.value = '';
  };

  const enviar = async (e) => {
    e.preventDefault();
    setError('');
    if (modo === 'dibujar' && !lienzo.current?.tieneFirma())
      return setError(
        lienzo.current?.tieneTrazo()
          ? 'El trazo es muy corto: haz tu firma completa, ocupando buena parte del recuadro.'
          : 'Dibuja tu firma en el recuadro antes de enviar.',
      );
    if (modo === 'imagen' && !imagen) return setError('Selecciona la imagen de tu firma.');
    if (!acepto) return setError('Marca la casilla de declaración para poder firmar.');
    setEnviando(true);
    const res = await firmarConToken(token, {
      firma: modo === 'dibujar' ? lienzo.current.exportar() : imagen,
      origen: modo === 'dibujar' ? 'dibujada' : 'imagen',
      cedula, // se vuelve a comprobar en el servidor
      evidencia: modo === 'dibujar' ? lienzo.current.evidencia() : { puntero: 'imagen' },
      huella: await huellaActa(acta),
      dispositivo: navigator.userAgent.slice(0, 200),
    });
    setEnviando(false);
    if (!res.ok) {
      if (res.bloqueado) {
        setResultado(null);
        setEnlace('bloqueado');
      } else setError(res.error);
      return;
    }
    const abierta = await abrirConCedula(token, cedula);
    if (abierta.ok) setResultado({ estado: abierta.estado, acta: abierta.acta });
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen bg-page">
      <header className="bg-linear-to-r from-brand-900 to-brand-700 border-b-4 border-accent-400">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-white font-extrabold text-lg leading-tight">CuescoIT <span className="text-accent-400 text-xs font-semibold tracking-widest">PALMA</span></p>
            <p className="text-brand-100 text-xs">Firma de acta de equipos</p>
          </div>
          <div className="bg-white rounded-lg px-3 py-2 shadow-md">
            <LogoAnimado className="w-32" />
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {['invalido', 'vencido', 'bloqueado'].includes(enlace) && (
          <Aviso tono="rojo" principal titulo={{ invalido: 'Enlace no válido', vencido: 'Este enlace venció', bloqueado: 'Enlace bloqueado' }[enlace]}>
            <p>
              {{
                invalido: 'No encontramos el acta de este enlace. Revisa que esté completo o pide al área de IT que te lo envíe de nuevo.',
                vencido: 'Por seguridad, los enlaces de firma duran 7 días. Pide al área de IT que te envíe uno nuevo.',
                bloqueado: 'Se escribió una cédula incorrecta demasiadas veces. Por seguridad el enlace se bloqueó: pide al área de IT que te envíe uno nuevo.',
              }[enlace]}
            </p>
          </Aviso>
        )}

        {enlace === 'cargando' && <p className="text-ink-soft text-center py-10" role="status">Cargando…</p>}

        {enlace === 'cedula' && !acta && (
          <form onSubmit={abrir} noValidate className="bg-surface border border-line rounded-2xl p-5 md:p-6 shadow-sm space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold text-ink">Firma de tu acta de equipo</h1>
              <p className="text-sm text-ink-soft mt-1">Para abrir el acta escribe tu número de cédula, el mismo que quedó registrado en ella.</p>
            </div>
            <Input
              label="Número de cédula"
              value={cedula}
              onChange={(e) => { setCedula(e.target.value); setErrorCedula(''); }}
              error={errorCedula}
              inputMode="numeric"
              autoComplete="off"
              placeholder="Escríbela completa, sin puntos"
              required
            />
            <Button type="submit" tamano="lg" className="w-full" disabled={enviando}>Abrir acta</Button>
            <p className="text-xs text-ink-muted">Después de 5 intentos con una cédula incorrecta el enlace se bloquea.</p>
          </form>
        )}

        {acta && (
          <>
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-ink">{acta.tipo === 'Cambio de accesorio' ? 'Acta de entrega de accesorio' : `Acta de ${acta.tipo.toLowerCase()} de equipo`}</h1>
              <p className="text-ink-soft text-sm mt-1">
                <span className="font-mono">{codigoActa(acta.id)}</span> · {fmt(acta.fecha)}
              </p>
            </div>

            {estado === 'por_verificar' && (
              <Aviso tono="azul" titulo="Firma recibida. Falta la verificación de IT">
                <p>Gracias, {acta.colaborador.split(' ')[0]}. Tu firma quedó registrada el {fmt(acta.fechaFirma)}.</p>
                <p><strong>El acta aún NO está autorizada:</strong> el administrador de IT debe verificar que la firma es tuya. Si algo no es válido, te enviarán de nuevo el enlace.</p>
              </Aviso>
            )}
            {estado === 'verificada' && (
              <Aviso tono="verde" titulo="Acta firmada y autorizada">
                <p>La firma fue verificada por el área de IT el {fmt(acta.fechaVerificacion)}. No tienes que hacer nada más.</p>
              </Aviso>
            )}
            {estado === 'firmable' && acta.motivoRechazo && (
              <Aviso tono="rojo" titulo="Tu firma anterior fue rechazada">
                <p>Motivo: {acta.motivoRechazo}</p>
                <p>Firma de nuevo más abajo.</p>
              </Aviso>
            )}

            <section className="bg-surface border border-line rounded-2xl p-5 md:p-6 shadow-sm" aria-labelledby="datos-acta">
              <h2 id="datos-acta" className="text-sm font-bold uppercase tracking-wider text-brand-700 mb-2">Datos del acta</h2>
              <dl>
                <Dato k="Colaborador" v={acta.colaborador} />
                <Dato k="Cédula" v={acta.cedulaParcial} />
                <Dato k="Área y cargo" v={`${acta.area} · ${acta.cargo}`} />
                <Dato k="Equipo" v={`${acta.dispositivo} ${acta.modelo}`} />
                <Dato k="Serial" v={acta.serie} />
                {acta.ram && <Dato k="Memoria RAM" v={acta.ram} />}
                {acta.almacenamiento && <Dato k="Almacenamiento" v={acta.almacenamiento} />}
                {acta.hostname && <Dato k="Hostname" v={acta.hostname} />}
                {(acta.accesorios ?? []).map((a) => <Dato key={`${a.tipo}-${a.serie}`} k={`Accesorio · ${a.tipo}`} v={textoAccesorio(a)} />)}
                <Dato k="Observaciones" v={acta.obs || 'Sin observaciones.'} />
              </dl>
              <p className="text-xs text-ink-muted mt-3">
                Al firmar declaras {acta.tipo === 'Devolución' ? 'devolver' : 'recibir'} {acta.tipo === 'Cambio de accesorio' ? 'el accesorio descrito' : 'el equipo descrito'} en el estado indicado y te comprometes a su cuidado y uso exclusivo para fines laborales.
              </p>
            </section>

            {estado === 'firmable' && (
              <form onSubmit={enviar} noValidate className="bg-surface border border-line rounded-2xl p-5 md:p-6 shadow-sm space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-ink">Tu firma</h2>
                  <p className="text-sm text-ink-soft">Dibújala con el dedo o sube una imagen de tu firma.</p>
                </div>

                <div role="radiogroup" aria-label="Cómo quieres firmar" className="grid grid-cols-2 gap-2 p-1 bg-page rounded-xl border border-line">
                  {[['dibujar', 'Dibujar con el dedo'], ['imagen', 'Subir una imagen']].map(([v, t]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={modo === v}
                      onClick={() => { setModo(v); setError(''); }}
                      className={`rounded-lg py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${modo === v ? 'bg-brand-700 text-white shadow-sm' : 'text-ink-soft hover:text-ink'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {modo === 'dibujar' ? (
                  <div className="space-y-2">
                    <LienzoFirma ref={lienzo} onCambio={setTrazado} />
                    <p className="mt-1 text-xs text-ink-muted sm:hidden">Si te queda justo, gira el celular a horizontal para firmar con más espacio.</p>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-ink-muted">{trazado ? 'Firma lista.' : 'Firma dentro del recuadro.'}</p>
                      <Button variante="fantasma" tamano="sm" onClick={() => lienzo.current?.limpiar()}>Borrar y repetir</Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="block">
                      <span className="block text-sm font-semibold text-ink mb-1">Imagen de tu firma (JPG o PNG)</span>
                      <input type="file" accept="image/*" onChange={subirImagen} className="block w-full text-sm text-ink-soft file:mr-3 file:rounded-lg file:border-0 file:bg-brand-700 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-brand-800" />
                    </label>
                    {imagen && (
                      <div className="bg-white border border-line rounded-xl p-3">
                        <img src={imagen} alt="Vista previa de tu firma" className="max-h-40 mx-auto" />
                      </div>
                    )}
                  </div>
                )}

                <Aviso tono="ambar" titulo="Importante: tu firma será verificada">
                  <p>El acta <strong>no queda autorizada</strong> al enviarla. El administrador de IT comprobará que la firma es realmente tuya; si no lo es (por ejemplo, una imagen que no te pertenece) se rechazará y tendrás que firmar de nuevo.</p>
                </Aviso>

                <label className="flex items-start gap-3 text-sm text-ink cursor-pointer">
                  <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-1 h-5 w-5 accent-brand-700 shrink-0" />
                  <span>Declaro que esta firma es mía y entiendo que el acta solo quedará autorizada cuando el administrador de IT la verifique.</span>
                </label>

                {error && <p role="alert" className="text-sm font-semibold text-danger-700">{error}</p>}

                <Button type="submit" tamano="lg" className="w-full" disabled={enviando}>
                  {enviando ? 'Enviando…' : 'Firmar y enviar'}
                </Button>
              </form>
            )}

            {estado === 'por_verificar' && <p className="text-center"><Badge tono="azul">Pendiente de verificación por IT</Badge></p>}
          </>
        )}

        <p className="text-center text-xs text-ink-muted">Extractora El Estero · Transformando el campo en energía</p>
      </div>
    </div>
  );
}
