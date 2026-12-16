// Ayudas de las pruebas: prepara la base de datos de pruebas y arranca la API en un puerto libre.
// Las pruebas BORRAN los datos de la base a la que apunte DATABASE_URL: usa siempre una base de pruebas.
process.env.DATABASE_URL ??= 'postgresql://postgres@localhost:5433/cuescoit_test';
process.env.NODE_ENV = 'test';

const { crearApp } = await import('../src/app.js');
const { pool } = await import('../src/db.js');
const { migrar } = await import('../scripts/migrar.js');
const { sembrar } = await import('../scripts/semilla.js');

export { pool };
export const CODIGO_IT = 'IT-ESTERO-2026';
export const CON_CODIGO = { 'x-codigo-it': CODIGO_IT }; // cabecera para borrar de verdad

export async function iniciar({ limitar = false, preparar = true } = {}) {
  if (!/test/i.test(process.env.DATABASE_URL)) throw new Error('Por seguridad las pruebas solo corren contra una base cuyo nombre contenga "test".');
  if (preparar) {
    await migrar({ silencioso: true });
    await sembrar({ silencioso: true, forzar: true, clave: 'admin123' });
  }
  const servidor = await new Promise((ok) => { const s = crearApp({ limitar }).listen(0, () => ok(s)); });
  const base = `http://localhost:${servidor.address().port}/api`;

  const api = async (metodo, ruta, cuerpo, token, extra = {}) => {
    const r = await fetch(base + ruta, {
      method: metodo,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    return { estado: r.status, cuerpo: await r.json().catch(() => null) };
  };
  // Sube un archivo como lo hace la página: el cuerpo es el archivo y el nombre va en una cabecera.
  const subir = async (ruta, nombre, contenido, token, tipo = 'application/octet-stream') => {
    const r = await fetch(base + ruta, {
      method: 'POST',
      headers: { 'content-type': tipo, 'x-nombre-archivo': encodeURIComponent(nombre), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: contenido,
    });
    return { estado: r.status, cuerpo: await r.json().catch(() => null) };
  };
  const bajar = async (ruta, token) => {
    const r = await fetch(base + ruta, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    return { estado: r.status, cabeceras: r.headers, contenido: Buffer.from(await r.arrayBuffer()) };
  };
  const login = async (identificador = 'admin', clave = 'admin123') => (await api('POST', '/auth/login', { identificador, clave })).cuerpo?.token;
  const cerrar = async ({ cerrarBase = true } = {}) => { servidor.closeAllConnections?.(); await new Promise((ok) => servidor.close(ok)); if (cerrarBase) await pool.end(); };
  return { api, subir, bajar, login, cerrar };
}

// PNG de 1x1 píxel (una "firma" válida para las pruebas).
export const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
