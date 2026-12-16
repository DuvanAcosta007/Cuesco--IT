import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import { consulta } from './db.js';
import { manejarErrores, rutaNoEncontrada } from './middleware/errores.js';
import { requiereSesion } from './middleware/auth.js';
import { rutasAuth } from './rutas/auth.js';
import { rutasEquipos } from './rutas/equipos.js';
import { rutasActas } from './rutas/actas.js';
import { rutasOrdenes } from './rutas/ordenes.js';
import { rutasDocumentos } from './rutas/documentos.js';
import { rutasEliminaciones } from './rutas/eliminaciones.js';
import { rutasFirma } from './rutas/firma.js';
import { rutasBitacora, rutasUsuarios } from './rutas/usuarios.js';

const limitador = (limit, mensaje) =>
  rateLimit({ windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: mensaje } });

// "limitar: false" solo se usa en las pruebas automáticas.
export function crearApp({ limitar = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (config.confiarEnProxy) app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: (origen, cb) => cb(null, !origen || config.origenesPermitidos.includes(origen)) }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/salud', async (_req, res) => {
    await consulta('SELECT 1');
    res.json({ ok: true, hora: new Date().toISOString() });
  });

  const sin = (_req, _res, next) => next();
  // Rutas públicas: límites por IP para frenar adivinación de contraseñas y de cédulas.
  app.use('/api/auth', limitar ? limitador(30, 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.') : sin, rutasAuth);
  app.use('/api/firma', limitar ? limitador(60, 'Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.') : sin, rutasFirma);

  // Todo lo demás exige haber iniciado sesión.
  app.use('/api', requiereSesion);
  app.use('/api/equipos', rutasEquipos);
  app.use('/api/actas', rutasActas);
  app.use('/api/ordenes', rutasOrdenes);
  app.use('/api/documentos', rutasDocumentos);
  app.use('/api/eliminaciones', rutasEliminaciones);
  app.use('/api/usuarios', rutasUsuarios);
  app.use('/api/bitacora', rutasBitacora);

  app.use(rutaNoEncontrada);
  app.use(manejarErrores);
  return app;
}
