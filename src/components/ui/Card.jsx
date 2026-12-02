export default function Card({ className = '', children, ...props }) {
  return (
    <div className={`bg-surface border border-line rounded-2xl p-6 shadow-sm ${className}`} {...props}>
      {children}
    </div>
  );
}
