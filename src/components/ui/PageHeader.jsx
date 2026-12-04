import LogoAnimado from './LogoAnimado';

// Banner de cabecera común a todas las secciones internas (Dashboard, Equipos, Actas, Mantenimientos):
// título, descripción, acciones opcionales y, a la derecha, el logo de la empresa (anima al pasar el cursor).
export default function PageHeader({ titulo, descripcion, children }) {
  return (
    <section className="tarjeta-viva mb-4 bg-linear-to-r from-brand-900 to-brand-700 border border-brand-800 rounded-2xl p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
      <div>
        <h1 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">{titulo}</h1>
        {descripcion && <p className="text-brand-100 mt-2 text-sm md:text-base">{descripcion}</p>}
        {children && <div className="flex flex-wrap items-center gap-3 mt-5">{children}</div>}
      </div>
      <div className="shrink-0 self-start sm:self-auto bg-white rounded-xl px-4 py-3 shadow-md">
        <LogoAnimado className="w-48 md:w-60" />
      </div>
    </section>
  );
}
