// Fachada de autenticación (ver data.js): backend real o demostración local según VITE_API_URL.
import { MODO_API } from './api';
import * as local from './authLocal';
import * as remoto from './authApi';

const m = MODO_API ? remoto : local;

export const { MIN_CLAVE, errorConfirmacion, iniciarSesion, registrarUsuario, actualizarCuenta, restablecerClave, restaurarSesion, cerrarSesion } = m;
