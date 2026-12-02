const PREFIJO = 'cuescoit:';

// Sesión del usuario: vive solo mientras la pestaña esté abierta.
export const sesion = {
  get() {
    try {
      return JSON.parse(sessionStorage.getItem(PREFIJO + 'usuario'));
    } catch {
      return null;
    }
  },
  set(usuario) {
    sessionStorage.setItem(PREFIJO + 'usuario', JSON.stringify(usuario));
  },
  clear() {
    sessionStorage.removeItem(PREFIJO + 'usuario');
  },
};

// Almacenamiento local (temporal, hasta tener backend). Todo pasa por aquí.
export const Store = {
  get(clave, semilla) {
    try {
      return JSON.parse(localStorage.getItem(PREFIJO + clave)) ?? structuredClone(semilla);
    } catch {
      return structuredClone(semilla);
    }
  },
  set(clave, valor) {
    localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
  },
  // Borra solo los datos de esta aplicación, nunca el resto del navegador.
  limpiarTodo() {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIJO))
      .forEach((k) => localStorage.removeItem(k));
  },
};
