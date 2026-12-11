import Card from './Card';
import Input from './Input';

// Barra de búsqueda y filtros de los listados (Equipos, Actas, Mantenimientos).
//   <BarraFiltros busqueda={q} onBusqueda={setQ} placeholder="…"
//     filtros={[{ etiqueta: 'Estado', valor, onCambiar, opciones, todos: 'Todos' }]} />
export default function BarraFiltros({ busqueda, onBusqueda, placeholder, filtros = [] }) {
  return (
    <Card className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5">
      <Input label="Buscar" type="search" placeholder={placeholder} value={busqueda} onChange={(e) => onBusqueda(e.target.value)} />
      {filtros.map((f) => (
        <Input key={f.etiqueta} as="select" label={f.etiqueta} value={f.valor} onChange={(e) => f.onCambiar(e.target.value)} opciones={f.opciones} todos={f.todos ?? 'Todos'} />
      ))}
    </Card>
  );
}
