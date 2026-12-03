import { useId } from 'react';

// Escena SVG propia: una palma de aceite y su racimo. Al tocarla, el árbol se sacude,
// el racimo se suelta y cae al suelo. Las animaciones viven en src/index.css.

const CX = 210; // centro de la copa
const CY = 255;

// Genera una fronda (hoja) con borde dentado a partir de un ángulo, largo y caída.
function fronda({ ang, largo, caida, ancho }) {
  const a = (ang * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const p0 = [CX, CY];
  const p1 = [CX + dx * largo * 0.72, CY + dy * largo * 0.72];
  const p2 = [p1[0] + dx * largo * 0.4, p1[1] + dy * largo * 0.4 + caida];

  const punto = (t) => {
    const u = 1 - t;
    return [
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ];
  };
  const tangente = (t) => {
    const u = 1 - t;
    const x = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const y = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    const n = Math.hypot(x, y) || 1;
    return [x / n, y / n];
  };

  const N = 14;
  const lado1 = [];
  const lado2 = [];
  const rib = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const [x, y] = punto(t);
    const [tx, ty] = tangente(t);
    const nx = -ty;
    const ny = tx;
    const perfil = Math.pow(Math.sin(Math.PI * Math.min(t * 1.05, 1)), 0.75) * ancho * (1 - 0.25 * t);
    const diente = i % 2 === 0 ? 1 : 0.68;
    lado1.push([x + nx * perfil * diente, y + ny * perfil * diente]);
    lado2.push([x - nx * perfil * diente, y - ny * perfil * diente]);
    rib.push([x, y]);
  }
  const f = (n) => n.toFixed(1);
  const trazo = (pts) => pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L');
  return {
    d: `M${trazo(lado1)} L${trazo([...lado2].reverse())} Z`,
    rib: `M${trazo(rib)}`,
  };
}

const ATRAS = [
  { ang: -8, largo: 150, caida: 12, ancho: 19 },
  { ang: 9, largo: 140, caida: 12, ancho: 19 },
  { ang: -78, largo: 150, caida: 70, ancho: 20 },
  { ang: -48, largo: 170, caida: 40, ancho: 21 },
  { ang: -18, largo: 175, caida: 20, ancho: 20 },
  { ang: 18, largo: 175, caida: 20, ancho: 20 },
  { ang: 48, largo: 170, caida: 40, ancho: 21 },
  { ang: 78, largo: 150, caida: 70, ancho: 20 },
].map((o) => ({ ...fronda(o), fill: '#25702a' }));

const FRENTE = [
  { ang: -112, largo: 150, caida: 70, ancho: 21, fill: '#2f8a30' },
  { ang: -64, largo: 168, caida: 52, ancho: 23, fill: '#3aa238' },
  { ang: -32, largo: 150, caida: 30, ancho: 22, fill: '#46b440' },
  { ang: 32, largo: 150, caida: 30, ancho: 22, fill: '#46b440' },
  { ang: 64, largo: 168, caida: 52, ancho: 23, fill: '#3aa238' },
  { ang: 112, largo: 150, caida: 70, ancho: 21, fill: '#2f8a30' },
].map((o) => ({ ...fronda(o), fill: o.fill }));

// Escamas (bases de las hojas) sobre el tronco.
const escamas = [];
for (let fila = 0; fila < 8; fila++) {
  const y = 268 + fila * 25;
  const prog = (y - 250) / 222;
  const xl = 185 - 25 * prog;
  const xr = 235 + 25 * prog;
  const n = 4;
  const w = (xr - xl) / n;
  const desfase = fila % 2 ? w / 2 : 0;
  for (let c = -1; c <= n; c++) {
    escamas.push({ x: xl + c * w + desfase, y, w, h: 24, k: `${fila}-${c}` });
  }
}

// Frutos del racimo en una rejilla dentro de una elipse.
const frutos = [];
for (let fila = 0, y = 20; y <= 92; fila++, y += 12.5) {
  for (let x = 14 + (fila % 2 ? 7.5 : 0); x <= 106; x += 15) {
    const e = ((x - 60) / 50) ** 2 + ((y - 55) / 40) ** 2;
    if (e > 1) continue;
    const h = (fila * 7 + Math.round(x)) % 9;
    const naranja = x < 66 && h > 5;
    frutos.push({
      x,
      y,
      fill: naranja ? (h % 2 ? '#e8631b' : '#f28b25') : ['#7d1b2b', '#8f2433', '#6c1726', '#84202f'][h % 4],
      k: `${fila}-${x}`,
    });
  }
}
const espinas = Array.from({ length: 16 }, (_, i) => {
  const ang = (i / 16) * Math.PI * 2;
  const x1 = 60 + Math.cos(ang) * 46;
  const y1 = 55 + Math.sin(ang) * 38;
  const x2 = 60 + Math.cos(ang) * 60;
  const y2 = 55 + Math.sin(ang) * 51;
  const cx = (x1 + x2) / 2 + Math.sin(ang) * 4;
  const cy = (y1 + y2) / 2 - Math.cos(ang) * 4;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
});

function Racimo() {
  return (
    <g>
      {espinas.map((d) => (
        <path key={d} d={d} stroke="#c9ab6a" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      ))}
      <ellipse cx="60" cy="55" rx="49" ry="41" fill="#4f121c" />
      {frutos.map((f) => (
        <g key={f.k}>
          <circle cx={f.x} cy={f.y} r="8.6" fill={f.fill} />
          <circle cx={f.x - 2.8} cy={f.y - 3} r="2.2" fill="#fff" opacity="0.3" />
          <circle cx={f.x + 1.5} cy={f.y - 5.2} r="1.5" fill="#2a0a10" />
        </g>
      ))}
      <g transform="translate(-10 44) rotate(-20)">
        <rect x="0" y="0" width="30" height="18" rx="4" fill="#c4a064" />
        <ellipse cx="1" cy="9" rx="4.5" ry="9" fill="#ead19a" />
        <path d="M8 3 H26 M8 9 H26 M8 15 H26" stroke="#a98245" strokeWidth="1" opacity="0.6" />
      </g>
    </g>
  );
}

/**
 * estado: 'colgado' (esperando clic) | 'cayendo' (animación) | 'revelado' (racimo en el suelo)
 */
export default function PalmaRacimo({ estado, className = '' }) {
  const id = useId().replace(/:/g, '');
  const moviendo = estado !== 'colgado';

  return (
    <svg viewBox="0 0 420 520" className={className} role="presentation" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-tronco`} x1="0" x2="1">
          <stop offset="0" stopColor="#8a7a45" />
          <stop offset="0.45" stopColor="#c0ae6c" />
          <stop offset="1" stopColor="#7d6e3d" />
        </linearGradient>
        <radialGradient id={`${id}-halo`} cx="0.5" cy="0.45" r="0.5">
          <stop offset="0" stopColor="#d9f99d" stopOpacity="0.55" />
          <stop offset="1" stopColor="#d9f99d" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <path d="M185 250 C178 330 170 410 160 472 L260 472 C250 410 242 330 235 250 Z" />
        </clipPath>
      </defs>

      <circle cx="210" cy="250" r="205" fill={`url(#${id}-halo)`} />

      {/* Suelo */}
      <ellipse cx="210" cy="490" rx="192" ry="22" fill="#6f5530" />
      <ellipse cx="205" cy="482" rx="152" ry="15" fill="#a67c42" />
      <ellipse cx="215" cy="477" rx="98" ry="9" fill="#c99d58" />

      {/* Tronco y fronda trasera */}
      <g className={moviendo ? 'palma-sacude' : 'palma-brisa'}>
        <path d="M185 250 C178 330 170 410 160 472 L260 472 C250 410 242 330 235 250 Z" fill={`url(#${id}-tronco)`} />
        <g clipPath={`url(#${id}-clip)`}>
          {escamas.map((s) => (
            <path
              key={s.k}
              d={`M${s.x.toFixed(1)} ${s.y} h${s.w.toFixed(1)} v${s.h * 0.55} q${(-s.w / 2).toFixed(1)} ${s.h * 0.55} ${(-s.w).toFixed(1)} 0 Z`}
              fill="#b5a361"
              stroke="#6d5f31"
              strokeWidth="1.4"
              opacity="0.9"
            />
          ))}
        </g>
        {ATRAS.map((f, i) => (
          <g key={i}>
            <path d={f.d} fill={f.fill} />
            <path d={f.rib} stroke="#173f1b" strokeWidth="2" fill="none" opacity="0.7" />
          </g>
        ))}
        <ellipse cx={CX} cy={CY + 8} rx="40" ry="17" fill="#1f5f26" />
      </g>

      {/* Racimo: cuelga en la copa y cae al suelo */}
      <g className={moviendo ? 'palma-sacude' : 'palma-brisa'}>
        <g className={estado === 'cayendo' ? 'racimo-cae' : estado === 'revelado' ? 'racimo-suelo' : ''}>
          <g transform="translate(156 255) scale(0.9)">
            <Racimo />
          </g>
        </g>
      </g>

      {/* Fronda delantera */}
      <g className={moviendo ? 'palma-sacude' : 'palma-brisa'}>
        {FRENTE.map((f, i) => (
          <g key={i}>
            <path d={f.d} fill={f.fill} />
            <path d={f.rib} stroke="#1b4d1f" strokeWidth="2" fill="none" opacity="0.65" />
          </g>
        ))}
      </g>

      {/* Impacto al caer */}
      {estado === 'cayendo' && (
        <g aria-hidden="true">
          <ellipse className="impacto-anillo" cx="332" cy="478" rx="30" ry="8" fill="none" stroke="#fde68a" strokeWidth="3" />
          <circle className="impacto-polvo" cx="316" cy="470" r="7" fill="#e7cf9b" style={{ animationDelay: '1.28s' }} />
          <circle className="impacto-polvo" cx="350" cy="472" r="6" fill="#e7cf9b" style={{ animationDelay: '1.34s' }} />
          <circle className="impacto-polvo" cx="334" cy="466" r="5" fill="#e7cf9b" style={{ animationDelay: '1.4s' }} />
        </g>
      )}
    </svg>
  );
}
