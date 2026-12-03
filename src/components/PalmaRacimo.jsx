import { useId } from 'react';
import palma from '../assets/palma.webp';
import racimo from '../assets/racimo.webp';

// Escena del login: una palma de aceite y su racimo (fotos recortadas con fondo transparente).
// Al tocarla, el árbol se sacude, el racimo se suelta y cae al suelo.
// Las animaciones viven en src/index.css (palma-sacude, racimo-cae, impacto-*).

/**
 * estado: 'colgado' (esperando clic) | 'cayendo' (animación) | 'revelado' (racimo en el suelo)
 */
export default function PalmaRacimo({ estado, className = '' }) {
  const id = useId().replace(/:/g, '');
  const moviendo = estado !== 'colgado';
  const mov = moviendo ? 'palma-sacude' : 'palma-brisa';
  const colgado = estado === 'colgado';

  // Racimo pequeño y pegado a la copa. Mientras cuelga va DETRÁS del tronco y de las hojas
  // (se ve nacer de la palma); al soltarse pasa al frente para caer sobre el suelo.
  const racimoSvg = (
    <g className={mov}>
      <g className={estado === 'cayendo' ? 'racimo-cae' : estado === 'revelado' ? 'racimo-suelo' : ''}>
        <image href={racimo} x="206" y="286" width="58" height="52" preserveAspectRatio="xMidYMid meet" />
      </g>
    </g>
  );

  return (
    <svg viewBox="0 -20 420 540" className={className} role="presentation" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f7fee7" stopOpacity="0.96" />
          <stop offset="0.7" stopColor="#d9f99d" stopOpacity="0.85" />
          <stop offset="1" stopColor="#bef264" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-suelo`} cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#8a6a3d" />
          <stop offset="1" stopColor="#4a3822" />
        </radialGradient>
      </defs>

      {/* Disco de luz detrás de la palma */}
      <circle cx="210" cy="235" r="205" fill={`url(#${id}-halo)`} />

      {/* Suelo (parte de atrás) */}
      <ellipse cx="210" cy="492" rx="195" ry="22" fill="#3f2f1d" />
      <ellipse cx="206" cy="484" rx="156" ry="15" fill="#5d4527" />

      {colgado && racimoSvg}

      {/* Palma */}
      <g className={mov}>
        {/* Más alta que ancha: se estira a propósito (preserveAspectRatio="none") */}
        <image href={palma} x="20" y="-3" width="380" height="470" preserveAspectRatio="none" />
      </g>

      {/* Tierra al pie del tronco y suelo delantero */}
      <ellipse cx="210" cy="472" rx="64" ry="12" fill={`url(#${id}-suelo)`} />
      <ellipse cx="216" cy="478" rx="98" ry="9" fill="#7c5f35" opacity="0.9" />

      {!colgado && racimoSvg}

      {/* Sombra e impacto al caer */}
      {estado === 'cayendo' && (
        <g aria-hidden="true">
          <ellipse className="impacto-anillo" cx="335" cy="492" rx="30" ry="8" fill="none" stroke="#fde68a" strokeWidth="3" />
          <circle className="impacto-polvo" cx="318" cy="486" r="7" fill="#e7cf9b" style={{ animationDelay: '1.28s' }} />
          <circle className="impacto-polvo" cx="352" cy="488" r="6" fill="#e7cf9b" style={{ animationDelay: '1.34s' }} />
          <circle className="impacto-polvo" cx="336" cy="482" r="5" fill="#e7cf9b" style={{ animationDelay: '1.4s' }} />
        </g>
      )}
    </svg>
  );
}
