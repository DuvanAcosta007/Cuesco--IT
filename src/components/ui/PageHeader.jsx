import Card from './Card';

// Cabecera de cada sección interna: mismo formato en todas (título, descripción y acciones).
export default function PageHeader({ titulo, descripcion, children }) {
  return (
    <Card className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-6 md:p-8 border-l-4 border-l-brand-700">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-ink">{titulo}</h1>
        {descripcion && <p className="text-ink-soft text-sm mt-1">{descripcion}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">{children}</div>}
    </Card>
  );
}
