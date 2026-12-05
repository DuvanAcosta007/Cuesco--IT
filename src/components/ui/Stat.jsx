import Aparecer from './Aparecer';
import Contador from './Contador';

const ACENTOS = {
  verde: 'text-brand-700',
  ambar: 'text-accent-700',
  rojo: 'text-danger-600',
  azul: 'text-info-700',
  neutro: 'text-ink',
};

export default function Stat({ etiqueta, valor, detalle, acento = 'neutro', retraso = 0 }) {
  return (
    <Aparecer retraso={retraso} className="h-full">
    <div className="bg-surface border border-line rounded-2xl p-5 tarjeta-viva h-full">
      <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{etiqueta}</p>
      <p className={`mt-2 text-3xl font-extrabold ${ACENTOS[acento]}`}>{typeof valor === 'number' ? <Contador valor={valor} /> : valor}</p>
      {detalle && <p className="mt-1 text-xs text-ink-muted">{detalle}</p>}
    </div>
    </Aparecer>
  );
}
