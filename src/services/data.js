// Fachada de datos: las páginas importan siempre de aquí. Con VITE_API_URL definida usan el backend
// (PostgreSQL); sin ella funcionan en modo demostración con los datos guardados en el navegador.
import { MODO_API } from './api';
import * as local from './dataLocal';
import * as remoto from './dataApi';

const m = MODO_API ? remoto : local;

export { MODO_API };
export const {
  equipos, actas, ordenes, serieDuplicada, historialEquipo, guardarEquipo, eliminarEquipo,
  registrarActa, registrarCambio, eliminarActa, detalleActa, generarEnlaceFirma, guardarContacto, estadoEnlace, abrirConCedula, firmarConToken,
  verificarFirma, rechazarFirma, registrarOrden, editarOrden, cambiarEstadoOrden, eliminarOrden, restablecerDemo, cargarDatos,
  listarDocumentos, subirDocumento, descargarDocumento, obtenerDocumento, eliminarDocumento,
  impactoEliminacion, listarEliminaciones, solicitarEliminacion, resolverEliminacion, retirarEliminacion,
} = m;
