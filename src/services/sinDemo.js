// Reemplazo vacío del modo demostración. Cuando la página se compila CON servidor (VITE_API_URL), Vite cambia
// dataLocal.js y authLocal.js por este archivo (ver vite.config.js): así los datos y la contraseña de ejemplo
// (usuario «admin») no viajan dentro del código que descarga cualquier visitante ni se ven al inspeccionar.
export const usuarios = { listar: () => [] };
