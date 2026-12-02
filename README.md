# Mis Gastos

Aplicación web progresiva (PWA) para llevar el control de gastos personales desde el móvil o el ordenador. Se instala como una app y los datos se sincronizan en la nube, así que se ven igual en el teléfono y en el ordenador.

**App:** https://joruxo.github.io/gastos/ — cada persona entra con su propia cuenta (se puede crear desde la pantalla de inicio).

## Características

- Gastos e ingresos en 21 categorías de serie, que cada usuario puede renombrar, ocultar, reordenar o ampliar con las suyas.
- **Importar extractos del banco** (PDF, CSV o texto pegado), leídos en el propio dispositivo: clasifica solo cada movimiento, aprende de lo que ya has clasificado y avisa de duplicados, traspasos entre tus cuentas y devoluciones. Revisión antes de guardar.
- Resumen mensual con gráfico y desglose por categoría, presupuestos por categoría y previsión de gastos fijos.
- Movimientos con buscador, calendario del mes, evolución mes a mes y control de deudas.
- Movimientos reembolsables (dinero que adelantas y te devuelven) que no ensucian las estadísticas.
- Varias cuentas o bancos por usuario, modo oscuro, exportación en CSV y copia de seguridad completa.
- Bienvenida guiada para cuentas nuevas y modo sin conexión (consulta de la última copia guardada en el dispositivo).
- Diseño adaptado al móvil y al ordenador.

## Tecnología

- Un único archivo `index.html` con todo el HTML, CSS y JavaScript, sin frameworks ni dependencias de compilación.
- Base de datos en la nube con Supabase: login por email y contraseña, y sincronización entre dispositivos.
- Cada usuario solo ve sus propios datos (seguridad por filas, RLS).
- Service worker (`sw.js`) para que la app cargue rápido y pueda abrirse sin conexión.
- Los PDF se leen con pdf.js (Mozilla), que se descarga solo la primera vez y se comprueba su huella antes de usarlo.

## Archivos del proyecto

- `index.html` — toda la aplicación.
- `manifest.json` — configuración de la PWA (nombre, iconos, colores).
- `sw.js` — service worker para la caché.
- `icon-192.png`, `icon-512.png` — iconos de la app.
- `tests/` — pruebas que se abren en el navegador (ver abajo).
- `supabase/` — SQL de tablas.
- `comprobar-sintaxis.js` — comprueba que el JavaScript no tiene errores de sintaxis (`node comprobar-sintaxis.js`).

## Pruebas

Con un servidor local en la carpeta (`python -m http.server 8765`):

- `http://localhost:8765/tests/` — pruebas del lector de extractos.
- `http://localhost:8765/tests/app.html` — la app entera con una base de datos falsa en memoria (no toca datos reales).

## Cómo desplegar

El proyecto se publica con GitHub Pages. Para actualizarlo:

1. Edita los archivos y haz commit a la rama `main`.
2. Si cambiaste algo importante, sube el número de versión de la caché en `sw.js`.
3. GitHub Pages publica los cambios automáticamente en uno o dos minutos.

## Privacidad

Los datos se guardan en Supabase (en la nube), protegidos por usuario: cada persona entra con su cuenta y solo ve sus propios movimientos. Los extractos del banco se leen en el propio dispositivo y no se envían a ningún sitio. Aun así, conviene exportar de vez en cuando una copia en CSV como respaldo.
