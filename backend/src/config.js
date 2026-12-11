import 'dotenv/config';

const requerida = (nombre, porDefecto) => {
  const v = process.env[nombre] ?? porDefecto;
  if (v === undefined || v === '') throw new Error(`Falta la variable de entorno ${nombre}. Revisa el archivo .env (hay un ejemplo en .env.example).`);
  return v;
};

const produccion = process.env.NODE_ENV === 'production';

// En producción no se aceptan valores de ejemplo para los secretos.
const secreto = (nombre) => {
  const v = requerida(nombre, produccion ? undefined : 'solo-para-desarrollo-cambiar-en-produccion-0123456789');
  if (produccion && (v.length < 32 || v.includes('cambiar'))) throw new Error(`${nombre} debe ser un texto largo y aleatorio (mínimo 32 caracteres).`);
  return v;
};

export const config = {
  produccion,
  puerto: Number(process.env.PORT ?? 3000),
  baseDeDatos: requerida('DATABASE_URL'),
  // Neon, Supabase y la mayoría de servicios en la nube exigen SSL.
  ssl: process.env.DATABASE_SSL === 'true',
  jwtSecreto: secreto('JWT_SECRETO'),
  jwtDuracion: process.env.JWT_DURACION ?? '8h',
  // Clave para cifrar los enlaces de firma que se vuelven a mostrar a IT.
  enlacesSecreto: secreto('ENLACES_SECRETO'),
  // Código que solo conoce el área de IT: se pide para crear una cuenta o restablecer una contraseña.
  codigoIT: requerida('CODIGO_ACCESO_IT', produccion ? undefined : 'IT-ESTERO-2026'),
  origenesPermitidos: (process.env.CORS_ORIGEN ?? 'http://localhost:5173,http://localhost:4173').split(',').map((s) => s.trim()).filter(Boolean),
  confiarEnProxy: process.env.CONFIAR_EN_PROXY === 'true',
  vigenciaEnlaceMs: 7 * 24 * 60 * 60 * 1000,
  maxIntentosCedula: 5,
};
