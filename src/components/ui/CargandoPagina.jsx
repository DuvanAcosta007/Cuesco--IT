import Page from './Page';

const Bloque = ({ alto }) => <div className={`esqueleto ${alto} rounded-2xl!`} />;

// Esqueleto de carga común a todas las secciones internas.
//   indicadores: fila de 4 tarjetas · filtros: barra de búsqueda · tarjetas: rejilla de 3 · tabla (por defecto)
export default function CargandoPagina({ banner = false, indicadores = false, filtros = true, tarjetas = false }) {
  return (
    <Page>
      <div role="status" aria-live="polite" className="space-y-6">
        <span className="sr-only">Cargando…</span>
        <Bloque alto={banner ? 'h-32 md:h-36' : 'h-28'} />
        {indicadores && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((n) => <Bloque key={n} alto="h-28" />)}
          </div>
        )}
        {filtros && <Bloque alto="h-24" />}
        {tarjetas ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((n) => <Bloque key={n} alto="h-52" />)}
          </div>
        ) : (
          <Bloque alto="h-80" />
        )}
      </div>
    </Page>
  );
}
