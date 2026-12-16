# Poner CuescoIT PALMA en la nube (Render, plan gratis)

Resultado: la página y la API quedan publicadas con HTTPS, conectadas a tu base de datos de Neon.
Tiempo estimado: 15 a 20 minutos.

## Antes de empezar
- Tu código debe estar en GitHub (rama `login-palma-animado` o `main`).
- Ten a mano la **cadena de conexión de Neon** (Neon → tu proyecto → *Connect*). Usa la contraseña **nueva** si ya la cambiaste.
- Decide un **código de acceso de IT** (`CODIGO_ACCESO_IT`): un texto que solo conozca el área de IT.

## Pasos
1. Entra a https://render.com y crea la cuenta con tu GitHub.
2. **New → Blueprint** y elige el repositorio `Cuesco--IT` (y la rama). Render lee `render.yaml` y propone 2 servicios: `cuescoit-api` y `cuescoit-palma`.
3. Render te pide los valores marcados como secretos:
   - `DATABASE_URL`: pega la cadena de Neon.
   - `CODIGO_ACCESO_IT`: tu código de IT.
   - `CORS_ORIGEN` y `VITE_API_URL`: déjalos vacíos por ahora (se llenan en el paso 5).
4. Pulsa **Apply**. Espera a que ambos servicios terminen de construirse. Anota las dos direcciones, por ejemplo:
   - API: `https://cuescoit-api.onrender.com`
   - Página: `https://cuescoit-palma.onrender.com`
5. Completa las direcciones cruzadas:
   - En `cuescoit-api` → *Environment* → `CORS_ORIGEN` = la dirección **de la página** (sin barra final).
   - En `cuescoit-palma` → *Environment* → `VITE_API_URL` = la dirección **de la API** (sin barra final).
   - En `cuescoit-palma` pulsa **Manual Deploy → Clear build cache & deploy**, porque la página se compila con esa dirección.
6. Prueba: abre `https://TU-API.onrender.com/api/salud` (debe responder `{"ok":true,...}`) y luego la página; inicia sesión con tu usuario.

## Cosas que debes saber del plan gratis
- La API **se duerme tras 15 minutos sin uso**; la primera visita después tarda cerca de un minuto. Para uso diario en planta conviene pasar al plan de pago (unos 7 USD/mes).
- La base de datos sigue en Neon, así que **no se pierde nada** cuando la API duerme.
- Cada vez que subas cambios a GitHub, Render vuelve a desplegar solo.
- Los secretos (`JWT_SECRETO`, `ENLACES_SECRETO`) los genera Render; no los cambies después, o se cierran las sesiones y se invalidan los enlaces de firma.

## Si algo falla
- Mira *Logs* del servicio `cuescoit-api` en Render.
- Error de CORS en el navegador: revisa que `CORS_ORIGEN` sea exactamente la dirección de la página.
- La página muestra datos de demostración: `VITE_API_URL` quedó vacío al compilar; corrige y vuelve a desplegar.
