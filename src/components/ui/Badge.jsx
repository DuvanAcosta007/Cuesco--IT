const TONOS = {
  verde: 'bg-brand-50 text-brand-800 border-brand-200',
  ambar: 'bg-accent-50 text-accent-700 border-accent-200',
  rojo: 'bg-danger-50 text-danger-700 border-danger-200',
  azul: 'bg-info-50 text-info-700 border-info-200',
  gris: 'bg-page text-ink-soft border-line',
};

export default function Badge({ tono = 'gris', children }) {
  return (
    <span className={`inline-block whitespace-nowrap text-xs px-2.5 py-1 rounded-md font-semibold border ${TONOS[tono] ?? TONOS.gris}`}>
      {children}
    </span>
  );
}
