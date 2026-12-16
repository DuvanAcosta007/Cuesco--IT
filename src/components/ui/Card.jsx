import Aparecer from './Aparecer';

// Tarjeta estándar: aparece al llegar con el scroll y reacciona al pasar el mouse
// (sube un poco y gana borde y sombra verde).
//   viva={false}  → sin efecto hover (tablas grandes)   aparecer={false} → sin entrada al hacer scroll
//   retraso       → pasos de 180 ms para escalonar varias tarjetas
export default function Card({ viva = true, aparecer = true, retraso = 0, className = '', children, ...props }) {
  const tarjeta = (
    <div className={`bg-surface border border-line rounded-2xl p-6 ${viva ? 'tarjeta-viva' : 'shadow-sm'} ${aparecer ? 'h-full' : ''} ${className}`} {...props}>
      {children}
    </div>
  );
  return aparecer ? <Aparecer retraso={retraso} className="h-full">{tarjeta}</Aparecer> : tarjeta;
}
