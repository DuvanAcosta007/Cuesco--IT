// Política de contraseña (debe coincidir con backend/src/validacion.js).
export const MIN_CLAVE = 6;
export const AYUDA_CLAVE = `Mínimo ${MIN_CLAVE} caracteres, con letras, números y un símbolo (por ejemplo @ o *).`;

// Devuelve el mensaje de error, o null si la contraseña cumple.
export function errorClave(clave) {
  if (clave.length < MIN_CLAVE) return `La contraseña debe tener mínimo ${MIN_CLAVE} caracteres.`;
  if (!/\p{L}/u.test(clave) || !/\p{N}/u.test(clave) || !/[^\p{L}\p{N}\s]/u.test(clave)) {
    return 'La contraseña debe incluir letras, números y un símbolo (por ejemplo @ o *).';
  }
  return null;
}
