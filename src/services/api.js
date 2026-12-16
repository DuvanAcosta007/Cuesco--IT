// Cliente HTTP del backend. Si VITE_API_URL no está definida, la aplicación funciona en modo demostración
// (datos en el navegador) y este archivo no se usa.
export const API_URL = String(import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
export const MODO_API = API_URL !== '';

const CLAVE_TOKEN = 'cuescoit:token';

export const token = {
  get() {
    try { return sessionStorage.getItem(CLAVE_TOKEN); } catch { return null; }
  },
  set(valor) {
    try { sessionStorage.setItem(CLAVE_TOKEN, valor); } catch { /* sin almacenamiento: la sesión dura lo que dure la página */ }
  },
  clear() {
    try { sessionStorage.removeItem(CLAVE_TOKEN); } catch { /* nada que borrar */ }
  },
};

// Se avisa a la aplicación cuando el servidor dice que la sesión ya no sirve (token vencido), para volver al login.
let alSesionExpirada = () => {};
export const cuandoExpireSesion = (fn) => { alSesionExpirada = fn; };

// Devuelve siempre { ok: true, datos } o { ok: false, error, campo?, estado?, ...extra }: las páginas no manejan excepciones de red.
export async function pedir(metodo, ruta, cuerpo, { publica = false, cabeceras: extra = {} } = {}) {
  const cabeceras = { Accept: 'application/json', ...extra };
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  const jwt = token.get();
  if (jwt && !publica) cabeceras.Authorization = `Bearer ${jwt}`;

  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}/api${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  } catch {
    return { ok: false, estado: 0, error: 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.' };
  }

  let datos = null;
  try { datos = await respuesta.json(); } catch { /* respuesta sin cuerpo */ }

  if (respuesta.ok) return { ok: true, datos };
  if (respuesta.status === 401 && jwt && !publica) alSesionExpirada();
  return { ...(datos ?? {}), ok: false, estado: respuesta.status, error: datos?.error ?? 'No se pudo completar la operación.' };
}

// Archivos: el cuerpo es el archivo tal cual (no JSON) y el nombre viaja en una cabecera.
export async function subirArchivo(ruta, archivo) {
  const cabeceras = { Accept: 'application/json', 'Content-Type': 'application/octet-stream', 'X-Nombre-Archivo': encodeURIComponent(archivo.name) };
  const jwt = token.get();
  if (jwt) cabeceras.Authorization = `Bearer ${jwt}`;
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}/api${ruta}`, { method: 'POST', headers: cabeceras, body: archivo });
  } catch {
    return { ok: false, estado: 0, error: 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.' };
  }
  let datos = null;
  try { datos = await respuesta.json(); } catch { /* respuesta sin cuerpo */ }
  if (respuesta.ok) return { ok: true, datos };
  if (respuesta.status === 401 && jwt) alSesionExpirada();
  return { ok: false, estado: respuesta.status, error: datos?.error ?? 'No se pudo subir el archivo.' };
}

export async function bajarArchivo(ruta) {
  const jwt = token.get();
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}/api${ruta}`, { headers: jwt ? { Authorization: `Bearer ${jwt}` } : {} });
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.' };
  }
  if (respuesta.ok) return { ok: true, blob: await respuesta.blob() };
  if (respuesta.status === 401 && jwt) alSesionExpirada();
  let datos = null;
  try { datos = await respuesta.json(); } catch { /* sin cuerpo */ }
  return { ok: false, error: datos?.error ?? 'No se pudo descargar el documento.' };
}

export const GET = (ruta, opciones) => pedir('GET', ruta, undefined, opciones);
export const POST = (ruta, cuerpo = {}, opciones) => pedir('POST', ruta, cuerpo, opciones);
export const PUT = (ruta, cuerpo, opciones) => pedir('PUT', ruta, cuerpo, opciones);
export const PATCH = (ruta, cuerpo = {}, opciones) => pedir('PATCH', ruta, cuerpo, opciones);
export const DELETE = (ruta, opciones) => pedir('DELETE', ruta, undefined, opciones);
