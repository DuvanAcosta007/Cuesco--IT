import { Children, cloneElement } from 'react';
import Card from './Card';

export const Celda = ({ className = '', etiqueta, children }) => (
  <td data-label={etiqueta} className={`px-4 py-3 ${className}`}>
    {children}
  </td>
);

// En pantallas angostas cada fila se apila como una tarjeta (sin scroll horizontal): ver .tabla-apilada en index.css.
// Tabla de los listados: encabezados accesibles, filas con hover, mensaje de vacío y conteo.
//   columnas: ['Código', 'Equipo', { texto: 'Acciones', derecha: true }]
//   renderFila(item) devuelve las <Celda> de cada fila.
export default function TablaDatos({ titulo, columnas, datos, total, unidad, vacio, renderFila }) {
  return (
    <Card viva={false} className="p-0 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="tabla-apilada w-full text-sm text-left">
          <caption className="sr-only">{titulo}</caption>
          <thead className="bg-page text-xs uppercase tracking-wider text-ink-soft">
            <tr>
              {columnas.map((c) => {
                const { texto, derecha } = typeof c === 'string' ? { texto: c } : c;
                return (
                  <th key={texto} scope="col" className={`px-4 py-3 ${derecha ? 'text-right' : ''}`}>
                    {texto}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {datos.map((item) => (
              <tr key={item.id} className="hover:bg-page">
                {Children.toArray(renderFila(item)).map((celda, i) => {
                  const c = columnas[i];
                  const etiqueta = typeof c === 'string' ? c : c?.texto;
                  return celda?.props && celda.props.etiqueta === undefined ? cloneElement(celda, { etiqueta }) : celda;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {datos.length === 0 && <p className="p-8 text-center text-sm text-ink-soft">{vacio}</p>}
      <p className="px-4 py-3 text-xs text-ink-muted border-t border-line">
        Mostrando {datos.length} de {total} {unidad}
      </p>
    </Card>
  );
}
