# CuescoIT PALMA · Control e inventario técnico

Plataforma interna para gestionar el inventario de equipos tecnológicos de la planta, sus actas de
entrega/devolución y las órdenes de mantenimiento.

**Estado actual:** frontend completo con datos de demostración guardados en el navegador
(`localStorage`). El backend y la base de datos se conectarán después (ver [Hoja de ruta](#hoja-de-ruta)).

## Módulos

| Módulo | Qué hace |
| --- | --- |
| **Dashboard** | Indicadores del inventario, estado de los equipos y actividad reciente. |
| **Equipos** | Alta, edición y búsqueda de equipos (código `EQ-0001`), serie única, hoja de vida con historial de actas y órdenes, exportación a CSV. |
| **Actas** | Entrega, devolución y préstamo temporal sobre equipos del inventario. Numeración `ACT-0001`, firma, impresión/PDF y exportación a CSV. Actualiza el estado del equipo automáticamente. |
| **Mantenimientos** | Órdenes `OS-0001` preventivas/correctivas con flujo Abierta → En proceso → Cerrada. Mueve el equipo a "En mantenimiento" y lo libera al cerrar. |
| **Usuarios** | Registro, inicio de sesión por usuario o cédula y recuperación de contraseña. Roles: administrador (puede eliminar) y técnico. |

## Cómo ejecutarlo

```bash
npm install
npm run dev       # desarrollo en http://localhost:5173
npm run build     # versión de producción en /dist
npm run lint      # revisión de código
```

**Acceso de demostración:** usuario `admin` · contraseña `admin123`.
Desde el Dashboard, el administrador puede restablecer los datos de ejemplo.

## Estructura

```
src/
├── components/        Header, Footer, Hero, Features, Logo (un solo encabezado y pie para todo el sitio)
│   └── ui/            Page, AuthCard, Button, Card, Input, Modal, ConfirmModal, Badge, Stat, PageHeader, ToastProvider
├── hooks/             useRoute (rutas con #/), useToast (avisos)
├── pages/             Home, Login, Registro, ResetPassword, Dashboard, Equipos, Actas, Mantenimientos
├── services/          data.js (acceso a datos), auth.js (usuarios), seed.js (datos demo)
└── utils/             helpers, constants, store, hash, imprimirActa
```

Las páginas **nunca** leen `localStorage` directamente: todo pasa por `services/`. Así, conectar el
backend consiste en cambiar el cuerpo de las funciones de `services/data.js` y `services/auth.js` por
llamadas a la API, sin tocar las páginas.

## Diseño y paleta

Toda la identidad visual vive en **`src/index.css`** (bloque `@theme`). Los componentes no usan colores
sueltos, solo nombres semánticos (`bg-brand-800`, `text-ink`, `border-line`, `bg-accent-400`...).
Para cambiar los colores del sitio completo basta editar ese archivo.

- **Marca:** verde palma (`brand`) · **Acento:** ámbar (`accent`) · fondo `page`, tarjetas `surface`.
- **Un solo `Header` y un solo `Footer`** se renderizan en `App.jsx` para todas las rutas; cambian solo
  los enlaces según haya sesión o no.
- **`Page`** (contenedor de páginas internas) y **`AuthCard`** (login, registro, recuperar clave)
  evitan repetir estructura. Contraste verificado con axe-core (WCAG AA).

## Hoja de ruta

1. **Backend y base de datos** (recomendado: Node + Express/Fastify con PostgreSQL, o Laravel con MySQL).
   Tablas sugeridas: `usuarios`, `equipos`, `actas`, `ordenes_mantenimiento`.
2. **Autenticación real:** contraseñas con bcrypt/argon2 en el servidor y sesión con JWT o cookie segura.
   El hash actual del frontend es solo para la demostración.
3. **Datos personales:** nombres y cédulas de colaboradores deben guardarse en el servidor con acceso
   controlado (Ley 1581 de 2012, protección de datos personales).
4. Módulo de **usuarios y roles** para el administrador, reportes y adjuntos (fotos del equipo, acta firmada).
5. Pruebas automáticas (Vitest + Testing Library) y despliegue.

## Notas

- Trabaja el proyecto fuera de carpetas sincronizadas (OneDrive) o excluye `node_modules` de la sincronización.
- Las rutas usan el hash de la URL (`#/equipos`), por lo que funcionan en cualquier hosting estático.
