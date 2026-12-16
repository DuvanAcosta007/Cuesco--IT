import { useVisible } from '../../hooks/useVisible';

// Envuelve un bloque y lo hace aparecer (fundido + subida) cuando entra en pantalla al hacer scroll.
//   <Aparecer retraso={2}> ... </Aparecer>   (retraso = pasos de 80 ms para escalonar varios)
export default function Aparecer({ retraso = 0, className = '', children }) {
  const [ref, visible] = useVisible();
  return (
    <div ref={ref} style={{ '--i': retraso }} className={`revela ${visible ? 'revela-visible' : ''} ${className}`}>
      {children}
    </div>
  );
}
