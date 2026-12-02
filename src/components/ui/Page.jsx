// Contenedor estándar de las secciones internas: mismo ancho, márgenes y espaciado en todas.
export default function Page({ className = '', children }) {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-8">
      <div className={`max-w-7xl mx-auto space-y-6 ${className}`}>{children}</div>
    </div>
  );
}
