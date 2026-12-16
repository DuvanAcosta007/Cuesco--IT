import { useEffect, useImperativeHandle, useRef } from 'react';

const ANCHO = 600;
const ALTO = 320; // más alto = más cómodo para firmar con el dedo en un celular

// Área para firmar con el dedo (o el mouse). Por fuera expone: limpiar(), exportar(), tieneFirma(), tieneTrazo() y evidencia().
// Se guarda cuántos trazos hizo, cuánto tardó y con qué tipo de puntero (dedo, lápiz o mouse): le sirve a IT
// para valorar la firma al revisarla.
export default function LienzoFirma({ ref, onCambio }) {
  const canvas = useRef(null);
  const dibujando = useRef(false);
  const ultimo = useRef(null);
  const trazo = useRef({ puntos: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
  const firmado = useRef(false);
  const rastro = useRef({ trazos: 0, inicio: 0, fin: 0, puntero: '' });

  const fondo = () => {
    const c = canvas.current.getContext('2d');
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, ANCHO, ALTO);
  };
  useEffect(fondo, []);

  // Una raya suelta no cuenta como firma: se pide un trazo con cierta extensión.
  const suficiente = () => {
    const t = trazo.current;
    return t.puntos > 20 && t.maxX - t.minX + (t.maxY - t.minY) > 80;
  };

  useImperativeHandle(ref, () => ({
    limpiar() {
      fondo();
      trazo.current = { puntos: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
      firmado.current = false;
      rastro.current = { trazos: 0, inicio: 0, fin: 0, puntero: '' };
      onCambio?.(false);
    },
    exportar: () => canvas.current.toDataURL('image/png'),
    tieneFirma: () => suficiente(),
    tieneTrazo: () => trazo.current.puntos > 0,
    evidencia: () => ({
      trazos: rastro.current.trazos,
      puntos: trazo.current.puntos,
      duracionMs: Math.max(0, rastro.current.fin - rastro.current.inicio),
      puntero: rastro.current.puntero,
    }),
  }));

  const punto = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * ANCHO) / r.width, y: ((e.clientY - r.top) * ALTO) / r.height };
  };

  const empezar = (e) => {
    canvas.current.setPointerCapture(e.pointerId);
    dibujando.current = true;
    ultimo.current = punto(e);
    const r = rastro.current;
    r.trazos += 1;
    r.puntero = e.pointerType;
    if (!r.inicio) r.inicio = Date.now();
  };

  const mover = (e) => {
    if (!dibujando.current) return;
    const p = punto(e);
    const c = canvas.current.getContext('2d');
    c.strokeStyle = '#0f172a';
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(ultimo.current.x, ultimo.current.y);
    c.lineTo(p.x, p.y);
    c.stroke();
    ultimo.current = p;
    rastro.current.fin = Date.now();
    const t = trazo.current;
    t.puntos += 1;
    t.minX = Math.min(t.minX, p.x); t.maxX = Math.max(t.maxX, p.x);
    t.minY = Math.min(t.minY, p.y); t.maxY = Math.max(t.maxY, p.y);
    if (!firmado.current && suficiente()) {
      firmado.current = true;
      onCambio?.(true);
    }
  };

  const terminar = () => {
    dibujando.current = false;
  };

  return (
    <canvas
      ref={canvas}
      width={ANCHO}
      height={ALTO}
      role="img"
      aria-label="Área de firma: dibuja tu firma con el dedo o el mouse"
      onPointerDown={empezar}
      onPointerMove={mover}
      onPointerUp={terminar}
      onPointerCancel={terminar}
      className="w-full h-auto rounded-xl border-2 border-dashed border-brand-600 bg-white touch-none cursor-crosshair"
    />
  );
}
