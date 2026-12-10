import { useRef, useState } from 'react';
import logoEstero from '../../assets/logo-estero.webp';

const CAPAS = ['engranaje', 'palma', 'gota', 'nombre', 'lema'];

// Logo de Extractora El Estero. Al pasar el cursor por encima (o al hacer clic / tocarlo) repite
// la animación de las capas de la carga inicial. Se ve siempre el logo completo; las capas solo se
// montan mientras dura la animación. Con "reducir movimiento" no anima.
export default function LogoAnimado({ className = '', id }) {
  const [animando, setAnimando] = useState(false);
  const ocupado = useRef(false);

  const iniciar = () => {
    if (ocupado.current) return; // no reiniciar mientras ya está animando
    ocupado.current = true;
    setAnimando(true);
  };
  const terminar = (e) => {
    if (!e.target.classList.contains('estero-lema')) return; // la última capa marca el final
    ocupado.current = false;
    setAnimando(false);
  };

  return (
    <div
      id={id}
      className={`logo-vivo ${animando ? 'animando' : ''} ${className}`}
      onPointerEnter={iniciar}
      onClick={iniciar}
      onAnimationEnd={terminar}
    >
      <img
        src={logoEstero}
        width="463"
        height="140"
        alt="Extractora El Estero. Transformando el campo en energía"
        className="logo-vivo-base"
        draggable="false"
      />
      {animando && (
        <div className="logo-vivo-escena" aria-hidden="true">
          {CAPAS.map((c) => (
            <img key={c} className={`capa estero-${c}`} src={`/capas-estero/estero-${c}.webp`} alt="" draggable="false" />
          ))}
        </div>
      )}
    </div>
  );
}
