import Stat from './Stat';

// Fila de indicadores (Dashboard, Mantenimientos). Cada item: { etiqueta, valor, detalle, acento }.
export default function Indicadores({ items }) {
  return (
    <section aria-label="Indicadores" className={`grid grid-cols-2 ${items.length > 5 ? 'lg:grid-cols-3' : items.length > 4 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-4`}>
      {items.map((it, i) => (
        <Stat key={it.etiqueta} retraso={i} {...it} />
      ))}
    </section>
  );
}
