// Preferencias de accesibilidad: se guardan en el navegador y se aplican como atributos data-*
// en <html>; toda la apariencia sale de src/index.css (ahí viven los temas).
// Se guardan fuera del prefijo de datos para que "Restablecer datos de demostración" no las borre.

const CLAVE = 'cuescoit-accesibilidad';

export const PREDETERMINADAS = {
  tema: 'claro', // 'claro' | 'oscuro' | 'auto' (según el sistema)
  texto: '100', // '100' | '125' | '150'
  contraste: false,
  movimiento: false, // true = reducir movimiento
  fuente: false, // fuente de alta legibilidad
  espaciado: false,
  enlaces: false, // subrayar siempre los enlaces
  cursor: false, // cursor grande
  foco: false, // indicador de foco reforzado
};

const oyentes = new Set();
let prefs = leer();

function leer() {
  try {
    return { ...PREDETERMINADAS, ...JSON.parse(localStorage.getItem(CLAVE)) };
  } catch {
    return { ...PREDETERMINADAS };
  }
}

const sistemaOscuro = () => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export function aplicar(p = prefs) {
  const html = document.documentElement;
  const oscuro = p.tema === 'oscuro' || (p.tema === 'auto' && sistemaOscuro());
  html.dataset.tema = oscuro ? 'oscuro' : 'claro';
  html.dataset.texto = p.texto;
  const marcar = (nombre, activo, valor) => {
    if (activo) html.dataset[nombre] = valor;
    else delete html.dataset[nombre];
  };
  marcar('contraste', p.contraste, 'alto');
  marcar('movimiento', p.movimiento, 'reducido');
  marcar('fuente', p.fuente, 'legible');
  marcar('espaciado', p.espaciado, 'amplio');
  marcar('enlaces', p.enlaces, 'subrayados');
  marcar('cursor', p.cursor, 'grande');
  marcar('foco', p.foco, 'reforzado');
}

export const obtener = () => prefs;

export function actualizar(cambios) {
  prefs = { ...prefs, ...cambios };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(prefs));
  } catch {
    /* sin almacenamiento: las preferencias duran solo esta visita */
  }
  aplicar();
  oyentes.forEach((f) => f());
}

export const restablecer = () => actualizar({ ...PREDETERMINADAS });

export function suscribir(f) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

// Con tema "auto" se sigue al sistema también si cambia mientras se usa la página.
export function iniciarAccesibilidad() {
  aplicar();
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (prefs.tema === 'auto') aplicar();
  });
}
