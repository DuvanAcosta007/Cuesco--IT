import { fmt } from '../../utils/helpers';

// Lista de eventos con título, detalle, fecha e insignia.
//   fechaAparte: la fecha va a la derecha (Dashboard); si no, junto al detalle (hoja de vida).
//   marco: la lista lleva borde redondeado.
export default function ListaActividad({ items, fechaAparte = false, marco = false }) {
  return (
    <ul className={`divide-y divide-line ${marco ? 'border border-line rounded-xl' : ''}`}>
      {items.map((it) => (
        <li key={it.clave} className={`py-3 flex items-center justify-between gap-4 ${marco ? 'px-4' : ''}`}>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{it.titulo}</p>
            <p className="text-xs text-ink-soft truncate">{fechaAparte ? it.detalle : `${it.detalle} · ${fmt(it.fecha)}`}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {fechaAparte && <span className="text-xs text-ink-muted hidden sm:inline">{fmt(it.fecha)}</span>}
            {it.badge}
          </div>
        </li>
      ))}
    </ul>
  );
}
