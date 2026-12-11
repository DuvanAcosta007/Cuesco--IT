const VARIANTES = {
  primario: 'bg-brand-700 hover:bg-brand-800 text-white shadow-sm',
  acento: 'bg-accent-400 hover:bg-accent-500 text-brand-950 shadow-sm',
  secundario: 'bg-surface border border-line text-ink hover:bg-page',
  peligro: 'bg-danger-600 hover:bg-danger-700 text-white shadow-sm',
  peligroSuave: 'border border-danger-200 text-danger-700 hover:bg-danger-50', // acciones destructivas dentro de filas
  fantasma: 'text-ink-soft hover:text-ink hover:bg-page',
  claro: 'border border-white/30 text-white hover:bg-white/10', // sobre fondos de marca
};

const TAMANOS = {
  sm: 'px-3 py-1.5 text-xs pointer-coarse:min-h-11 pointer-coarse:px-4',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-6 h-12 text-base',
};

export default function Button({ variante = 'primario', tamano = 'md', type = 'button', className = '', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50 disabled:cursor-not-allowed ${VARIANTES[variante]} ${TAMANOS[tamano]} ${className}`}
      {...props}
    />
  );
}
