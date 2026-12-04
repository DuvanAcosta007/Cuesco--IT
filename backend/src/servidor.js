import { config } from './config.js';
import { crearApp } from './app.js';
import { pool } from './db.js';

const app = crearApp();
const servidor = app.listen(config.puerto, () => {
  console.log(`CuescoIT API escuchando en el puerto ${config.puerto} (${config.produccion ? 'producción' : 'desarrollo'})`);
});

// Cierre ordenado cuando el servicio se reinicia o se detiene.
const cerrar = () => servidor.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGTERM', cerrar);
process.on('SIGINT', cerrar);
