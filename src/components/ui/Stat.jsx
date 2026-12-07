import Aparecer from './Aparecer';
import Contador from './Contador';

const ACENTOS = {
  verde: 'text-brand-700',
  ambar: 'text-accent-700',
  rojo: 'text-danger-600',
  azul: 'text-info-700',
  neutro: 'text-ink',
};

export default function Stat({ etiqueta, valor, detalle, acento = 'neutro', retraso = 0, onClick }) {
  const Caja = onClick ? 'button' : 'div';
  return (
    <Aparecer retraso={retraso} className="h-full">
    <Caja
      {...(onClick ? { type: 'button', onClick } : {})}
      className={`bg-surface border border-line rounded-2xl p-5 tarjeta-viva h-full w-full text-left ${
        onClick ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500' : ''
      }`}
    >
      <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{etiqueta}</p>
      <p className={`mt-2 text-3xl font-extrabold ${ACENTOS[acento]}`}>{typeof valor === 'number' ? <Contador valor={valor} /> : valor}</p>
      {detalle && <p className="mt-1 text-xs text-ink-muted">{detalle}</p>}
    </Caja>
    </Aparecer>
  );
}
