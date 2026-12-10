# CuescoIT PALMA · Backend (API + PostgreSQL)

API REST que guarda en una **base de datos PostgreSQL en la nube** el inventario de equipos, las actas con su firma
y las órdenes de mantenimiento. La usa el área de IT (4–5 personas, todas administradoras); el colaborador solo
entra por el **enlace de firma** de su acta.

**Tecnología:** Node 22 · Express 5 · PostgreSQL 16 · `pg` · zod (validación) · bcrypt · JWT · helmet · CORS · rate limit.

## 1. Puesta en marcha (local)

Necesitas Node 22+ y una base PostgreSQL (local, o gratis en [Neon](https://neon.tech) / [Supabase](https://supabase.com)).

```bash
cd backend
npm install
cp .env.example .env        # en Windows: copy .env.example .env  → luego edita DATABASE_URL y los secretos
npm run db:preparar         # crea las tablas y carga los datos de ejemplo (usuario admin / admin123)
npm run dev                 # API en http://localhost:3000   (comprobar: http://localhost:3000/api/salud)
```

Conectar el frontend (en la carpeta raíz del proyecto):

```bash
# archivo .env.local en la raíz:  VITE_API_URL=http://localhost:3000
npm run dev
```

Sin `VITE_API_URL` el frontend sigue funcionando en **modo demostración** (datos en el navegador). Con ella usa la API.
Si cambias `VITE_API_URL`, vuelve a ejecutar `npm run dev` o `npm run build`.

### Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor con recarga automática. |
| `npm start` | Servidor para producción. |
| `npm run db:migrar` | Aplica los archivos de `db/migraciones` que falten (seguro de repetir). |
| `npm run db:semilla` | Carga los datos de ejemplo solo si la base está vacía. |
| `npm run db:preparar` | Migrar + semilla. |
| `npm test` | 53 pruebas automáticas (usan una base aparte cuyo nombre contiene `test`). |

### Variables de entorno (`.env`)

| Variable | Para qué sirve |
| --- | --- |
| `DATABASE_URL` | Cadena de conexión a PostgreSQL. |
| `DATABASE_SSL` | `true` en Neon/Supabase y la mayoría de nubes. |
| `JWT_SECRETO` | Firma las sesiones. En producción: texto aleatorio de 32+ caracteres. |
| `ENLACES_SECRETO` | Cifra los enlaces de firma guardados. 32+ caracteres en producción. |
| `CODIGO_ACCESO_IT` | Código que solo conoce IT: se pide para **restablecer una contraseña**. Las cuentas nuevas se crean *pendientes* y las aprueba el superadministrador. |
| `CORS_ORIGEN` | Direcciones de la página que pueden llamar a la API (separadas por coma). |
| `CONFIAR_EN_PROXY` | `true` detrás de Render/Railway/Nginx para leer bien la IP real. |
| `ADMIN_CLAVE_INICIAL` | Contraseña del usuario `admin` que crea la semilla. |

Genera secretos así: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

## 2. Modelo de datos

```mermaid
erDiagram
  usuarios ||--o{ actas : "registra (técnico)"
  usuarios ||--o{ ordenes : "registra (técnico)"
  equipos  ||--o{ actas : "tiene"
  equipos  ||--o{ ordenes : "tiene"
  equipos  ||--o{ documentos : "adjunta"
  actas    ||--o{ documentos : "adjunta"
  actas    ||--o{ enlaces_firma : "se firma por"
  actas    ||--o{ firmas_historial : "guarda cada firma"
  usuarios ||--o{ bitacora : "deja rastro"
```

| Tabla | Contenido |
| --- | --- |
| `usuarios` | Personal de IT. Contraseña con **bcrypt** (nunca en texto). Todos son administradores. |
| `equipos` | Inventario. **Serial** único (sin importar mayúsculas ni espacios); `telefono` obligatorio solo en Teléfono y Tablet. Estados: Disponible, Asignado, En mantenimiento, Dado de baja. |
| `actas` | Entrega / devolución / préstamo. Guarda una copia de los datos del equipo al momento del acta, y la firma con su evidencia (origen, huella SHA-256, dispositivo, IP, fecha). |
| `enlaces_firma` | Un enlace por acta: solo se guarda el **hash** del token, intentos de cédula, bloqueo y vencimiento. |
| `firmas_historial` | Todas las firmas recibidas y cómo se resolvieron (verificada / rechazada y por qué). |
| `documentos` | Archivos adjuntos (PDF, PNG/JPG, Word, Excel; máx. **5 MB** y 30 por equipo o acta) guardados en la propia base de datos (`BYTEA`), así van en las copias de seguridad. Se comprueba la extensión **y** el contenido real del archivo. |
| `ordenes` | Mantenimientos preventivos/correctivos: Abierta → En proceso → Cerrada. |
| `bitacora` | Registro de auditoría: quién hizo qué, cuándo y desde qué IP. |

Un equipo con actas u órdenes **no se borra** (se da de baja) para no perder el historial.

## 3. Flujo de la firma del colaborador

1. IT crea el acta → pulsa **Enviar a firmar** → el sistema genera un enlace (token aleatorio de 192 bits, válido 7 días).
2. IT lo manda por **WhatsApp o correo** (se abren con el mensaje listo).
3. El colaborador abre el enlace y **escribe su cédula** (la del acta). Antes de eso no ve nada del acta.
   **5 cédulas incorrectas bloquean el enlace**; IT genera uno nuevo.
4. Firma **dibujando con el dedo o subiendo una imagen**. El acta queda **Por verificar**: aún no está autorizada.
5. IT compara la firma y **verifica** (el acta queda autorizada) o **rechaza con motivo** (el mismo enlace vuelve a servir).
6. Solo las actas verificadas imprimen la firma. Todo queda en la bitácora.

## 4. Endpoints

Todos bajo `/api`. Los de IT exigen `Authorization: Bearer <token>`.

| Método y ruta | Descripción |
| --- | --- |
| `GET /salud` | Comprueba que la API responde. |
| `POST /auth/login` · `/auth/registro` · `/auth/restablecer` · `GET /auth/yo` | Acceso del personal de IT (registro y restablecer piden `codigoIT`). |
| `GET/POST /equipos` · `PUT/DELETE /equipos/:id` · `GET /equipos/:id/historial` | Inventario. |
| `GET/POST /actas` · `GET/DELETE /actas/:id` | Actas (el detalle trae la imagen de la firma). |
| `PATCH /actas/:id/contacto` · `POST /actas/:id/enlace` | Celular/correo del colaborador y enlace de firma. |
| `POST /actas/:id/verificar` · `POST /actas/:id/rechazar` | Decisión de IT sobre la firma. |
| `GET/POST /documentos/equipo/:id` · `GET/POST /documentos/acta/:id` · `GET/DELETE /documentos/:id` | Documentos adjuntos: el cuerpo del `POST` es el archivo (`Content-Type: application/octet-stream`) y el nombre va en la cabecera `X-Nombre-Archivo`. |
| `GET/POST /ordenes` · `PUT/DELETE /ordenes/:id` · `PATCH /ordenes/:id/estado` | Mantenimientos. |
| `GET /usuarios` · `PATCH /usuarios/:id/activo` · `GET /bitacora` | Administración y auditoría. |
| `GET /firma/:token` · `POST /firma/:token/abrir` · `POST /firma/:token/firmar` | **Públicas**: las usa el colaborador. |

## 5. Seguridad

- Contraseñas con bcrypt (coste 12); el login tarda lo mismo exista o no el usuario.
- Sesión con JWT de 8 horas; se revisa en cada petición que el usuario siga activo.
- Registro y recuperación de contraseña solo con el **código de IT** (sin él, cualquiera podría crearse como administrador).
- Enlaces de firma: token aleatorio, guardado como hash; cédula obligatoria; bloqueo a los 5 intentos (contado con bloqueo de fila, también seguro si llegan en paralelo); vence a los 7 días; el enlace nuevo invalida el anterior.
- La IP y la hora de cada firma las registra el servidor, no el navegador.
- Validación de todos los datos con zod; consultas parametrizadas (sin inyección SQL); `helmet`, CORS con lista de orígenes y límite de peticiones en login y firma.
- En producción la API se niega a arrancar con secretos de ejemplo o cortos.

## 6. Publicar en la nube (resumen)

1. **Base de datos:** crea un proyecto gratis en Neon o Supabase y copia la cadena de conexión (`DATABASE_URL`, con `DATABASE_SSL=true`).
2. **API:** súbela a Render o Railway (carpeta `backend`, comando de inicio `npm start`). Variables: las de la tabla de arriba con `NODE_ENV=production`, `CONFIAR_EN_PROXY=true` y `CORS_ORIGEN` = la dirección de tu página.
3. Una sola vez: `npm run db:preparar` (desde tu equipo con `DATABASE_URL` apuntando a la nube, o desde la consola del servicio).
4. **Página:** al compilar el frontend define `VITE_API_URL` con la dirección pública de la API y publica `dist/` (Netlify, Vercel, Render Static…). Usa **HTTPS** en ambos.
5. **Entra con `admin` / `admin123` y cambia esa contraseña de inmediato** (Recuperar acceso con el código de IT), y cambia `CODIGO_ACCESO_IT`.

## 7. Límites actuales y siguientes pasos

- WhatsApp y correo **abren el mensaje ya escrito**; falta pulsar enviar. El envío automático requiere un proveedor (WhatsApp Business API / SMTP).
- Una mejora de seguridad opcional: código de un solo uso enviado al celular del colaborador, además de la cédula.
- Copias de seguridad: las ofrecen Neon/Supabase; conviene activarlas y probar una restauración.

## Aprobación de cuentas nuevas

- Quien se registra queda **pendiente** y no puede iniciar sesión hasta que el **superadministrador** lo apruebe (menú **Solicitudes**).
- El superadministrador es el primer usuario (`admin` en la semilla). Todos los demás usuarios tienen el mismo acceso al sistema; solo él aprueba o rechaza cuentas y puede dar de baja.
- Una base que ya existía: `npm run db:preparar` aplica la migración `002_aprobacion_usuarios.sql` (las cuentas actuales quedan activas y la primera pasa a superadmin).
- Cada aprobación o rechazo queda en la bitácora (`cuenta_aprobada`, `cuenta_rechazada`).

## Recuperar el acceso (crear o restablecer el superadministrador)

Si borraste los usuarios o te quedaste sin acceso, desde la carpeta `backend`:

```
npm run admin:crear -- <usuario> <contraseña> [cédula] [nombre completo]
```

Ejemplo: `npm run admin:crear -- duvan.admin MiClave123 1098765432 "Duvan Acosta"`.
Si el usuario ya existe, se le restablece la contraseña y queda activo y como superadministrador. (`db:preparar` solo carga el usuario `admin` cuando no hay usuarios **ni equipos**.)

## Empezar con información real (borrar los datos de ejemplo)

```
cd backend
npm run datos:limpiar -- --confirmar
```

Borra todos los equipos, actas, firmas, documentos y órdenes de mantenimiento, y los códigos vuelven a empezar desde 1. **Los usuarios se conservan** (no pierdes tu acceso). Añade `--bitacora` para borrar también la bitácora de auditoría. Es irreversible: úsalo una sola vez, antes de cargar datos reales.
