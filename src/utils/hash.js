// SHA-256 en JavaScript puro (no depende de crypto.subtle, que solo existe en HTTPS/localhost).
// Solo para la fase de demostración sin backend: el hash real de contraseñas
// (bcrypt/argon2 con sal) debe hacerse en el servidor.

const RAIZ = 2 ** 32;
const K = [];
const H0 = [];

(function precalcular() {
  let n = 2;
  while (K.length < 64) {
    let primo = true;
    for (let i = 2; i * i <= n; i++) {
      if (n % i === 0) { primo = false; break; }
    }
    if (primo) {
      if (H0.length < 8) H0.push((Math.pow(n, 1 / 2) % 1 * RAIZ) | 0);
      K.push((Math.pow(n, 1 / 3) % 1 * RAIZ) | 0);
    }
    n++;
  }
})();

const rotr = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256(texto) {
  const bytes = new TextEncoder().encode(texto);
  const largo = bytes.length;
  const total = (((largo + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(total);
  buf.set(bytes);
  buf[largo] = 0x80;
  const vista = new DataView(buf.buffer);
  vista.setUint32(total - 8, Math.floor((largo * 8) / RAIZ));
  vista.setUint32(total - 4, (largo * 8) >>> 0);

  let h = H0.slice();
  const w = new Int32Array(64);

  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = vista.getInt32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15];
      const b = w[i - 2];
      const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
      const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h = [h[0] + a, h[1] + b, h[2] + c, h[3] + d, h[4] + e, h[5] + f, h[6] + g, h[7] + hh].map((x) => x | 0);
  }

  return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
