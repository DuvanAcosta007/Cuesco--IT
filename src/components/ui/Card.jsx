export default function Card({ viva = false, className = '', children, ...props }) {
  return (
    <div className={`bg-surface border border-line rounded-2xl p-6 ${viva ? 'tarjeta-viva' : 'shadow-sm'} ${className}`} {...props}>
      {children}
    </div>
  );
}
