# Mis Gastos — contexto del proyecto

## Qué es esto
Una PWA (Progressive Web App) de control de gastos personales. Un único fichero `index.html` con HTML, CSS y JavaScript "vanilla" (sin frameworks ni librerías de build). Pensada para instalarse como app en el móvil y usarse también desde el ordenador.

- **URL en producción:** https://joruxo.github.io/gastos/
- **Repositorio GitHub:** https://github.com/JoRuXo/gastos
- **Ficheros:** `index.html` (todo el código), `manifest.json`, `sw.js` (service worker), `icon-192.png`, `icon-512.png`, `tests/` (pruebas, ver «Pruebas»), `supabase/reglas.sql` (SQL de la tabla `reglas`), `.claude/skills/` (skills del proyecto: `entregar-cambio` y `categorizar-movimientos`), `comprobar-sintaxis.js`, `README.md`, `.github/workflows/mantener-despierta.yml` (tarea diaria anti-pausa), `docker-compose.yml`, y los de Docker (`Dockerfile`, `.dockerignore`: este último excluye `muestras/` para que los extractos reales nunca entren en una imagen)

> **Un solo repositorio para todos.** Desde el 3 de julio de 2026 hay **un único repo/app** (`gastos`) que usan Alberto, Noel, David y Verónica. Cada uno entra con **su propia cuenta** y solo ve sus datos (RLS). Antes había 4 repos separados (gastos-Joruxo, gastos-Noel, gastos-david, gastos-veronica); ahora esos 4 quedan como **redirecciones** a esta URL. Ver sección "Un solo repositorio para todos".

## Sobre Alberto (el usuario)
- Español de Valencia, vive en Aalsmeer (Países Bajos) desde el 20 de mayo de 2026.
- Trabaja en el sector floricultor/horticultura.
- Nivel técnico medio-bajo: entiende la lógica de la app pero no es desarrollador profesional.
- **Prefiere explicaciones en lenguaje sencillo, sin tecnicismos sin explicar.**
- Conversaciones siempre en español.
- Cambios de código: mostrar solo lo que cambia, no reescribir el fichero entero salvo que se pida explícitamente. Explicar el cambio después en una o dos frases simples.

## Decisiones técnicas — NO cambiar sin confirmar con Alberto
| Decisión | Por qué |
|---|---|
| Un solo fichero `index.html` | Despliegue trivial en GitHub Pages, sin build |
| Vanilla JS (sin React/Vue/jQuery) | Ligero, legible, sin dependencias |
| Supabase como base de datos en la nube | Sincroniza datos entre móvil y ordenador |
| Un solo repositorio para todos | Se mantiene y despliega una sola vez; cada persona entra con su cuenta |
| IDs de categoría | Sagrados — están en datos reales guardados, nunca cambiarlos |
| Modelo de IA | Hoy no se usa IA. Si algún día se añade (Edge Function), Alberto autorizó el 1 dic 2026 usar **un modelo actual de Claude** en vez del viejo `claude-sonnet-4-20250514` |
| Leer extractos **en el propio dispositivo**, sin IA | Gratis y los datos del banco no salen del móvil (decisión del 1 dic 2026) |

## Estado actual de la arquitectura

### Backend: Supabase (NO localStorage)
La app migró de `localStorage` a Supabase para sincronizar datos en tiempo real entre dispositivos.

- **Proyecto Supabase:** ID `zlsuswrmzyecktkiwymi`, URL `https://zlsuswrmzyecktkiwymi.supabase.co`
- Las claves (`SUPABASE_URL` y `SUPABASE_KEY`, la publishable/anon key) están **ya puestas dentro del `index.html`**, cerca del principio del script. No son secretas (están pensadas para ir en el navegador).
- **Autenticación:** login con email/contraseña vía `sb.auth.signInWithPassword`. Hay botón de cuenta (👤 en el topbar) con opción de cerrar sesión (`sb.auth.signOut`).
- **`storageKey`:** `sb-gastos-auth` (única, ya no hay una por persona porque solo hay una app en un dominio).
- **Row Level Security (RLS):** cada usuario solo ve sus propias filas (`auth.uid() = user_id`).

### Tablas en Supabase

**`gastos`** — movimientos (gastos e ingresos):
```sql
id          text        primary key
user_id     uuid        not null default auth.uid()
amount      float8      not null
category_id text        not null
note        text        not null default ''
date        date        not null
kind        text        not null default 'gasto'   -- 'gasto' | 'ingreso'
created_at  timestamptz not null default now()
```

**`deudas`** — deudas con otras personas:
```sql
id          text        primary key
user_id     uuid        not null default auth.uid()
persona     text        not null
amount      float8      not null
direction   text        not null    -- 'te_deben' | 'debes'
note        text        not null default ''
date        date        not null
settled     boolean     not null default false
created_at  timestamptz not null default now()
```

**`perfiles`** — ajustes propios de cada usuario (añadida el 26 jul 2026):
```sql
user_id       uuid        primary key references auth.users(id) on delete cascade default auth.uid()
ciudad        text        not null default ''      -- sale en el subtítulo de la cabecera
etapa_nombre  text        not null default ''      -- p. ej. "Holanda"
etapa_inicio  date                                 -- null = sin etapa configurada
cuentas       text[]      not null default '{}'    -- sus bancos, p. ej. {Santander,"Trade Republic"}
created_at    timestamptz not null default now()
updated_at    timestamptz not null default now()
```

**`fijos`** — cuotas mensuales, **solo para previsión** (no generan movimientos):
```sql
id          text        primary key
user_id     uuid        not null default auth.uid()
concepto    text        not null default ''
amount      float8      not null
category_id text        not null default 'otros'
dia         int                                    -- día del mes en que suele cobrarse (opcional)
cuenta      text        not null default ''
activo      boolean     not null default true      -- false = no cuenta en la previsión
created_at  timestamptz not null default now()
```

**`presupuestos`** — límite mensual por categoría:
```sql
user_id     uuid        not null default auth.uid()
category_id text        not null
importe     float8      not null
updated_at  timestamptz not null default now()
primary key (user_id, category_id)
```

**`categorias`** — cómo ve cada usuario sus categorías (añadida el 26 jul 2026):
```sql
user_id    uuid    not null default auth.uid()
cat_id     text    not null       -- NUNCA se renombra: está escrito en los movimientos
label      text                   -- null = usar el nombre de serie
emoji      text
color      text
oculta     boolean not null default false
propia     boolean not null default false   -- true = la creó el usuario
orden      int                              -- posición al reordenar con ▲▼ (Fase 4)
updated_at timestamptz not null default now()
primary key (user_id, cat_id)
```

**`reglas`** — reglas de clasificación al importar (creada el 1 dic 2026):
```sql
user_id     uuid        not null default auth.uid() references auth.users(id) on delete cascade
patron      text        not null      -- texto que debe contener el concepto, p. ej. "albert heijn"
category_id text        not null
updated_at  timestamptz not null default now()
primary key (user_id, patron)
```
Su SQL está en `supabase/reglas.sql` (se puede volver a ejecutar sin problema). Si la tabla no existiera, la app seguiría funcionando sin el botón «Recordar siempre» ni la hoja de reglas (`reglasDisponibles = false`).

⚠️ **Acceso a Supabase desde Claude:** el conector de Supabase de Claude está enlazado a **otra cuenta** (solo ve el proyecto «albertorc.verdnatura»), no a la de la app (proyecto `mis-gastos`, cuenta «JoRuXo's»). Para tocar la base de datos de la app se usa el **SQL Editor en el navegador integrado**, con Alberto iniciando sesión; o habría que volver a conectar el conector con la cuenta buena. **No tocar nunca** el proyecto «albertorc.verdnatura».

La tabla `gastos` tiene además:
- `cuenta text not null default ''` — de qué banco sale el movimiento.
- `reembolsable boolean not null default false` / `reembolsado boolean not null default false` — ver «Movimientos reembolsables».

Las **seis** tablas (`gastos`, `deudas`, `perfiles`, `fijos`, `presupuestos`, `categorias`) —siete con `reglas`— tienen RLS activado con 4 políticas (select/insert/update/delete), con nombres en español (`ver propios gastos`, `crear propias deudas`, `editar propio perfil`, `borrar propios fijos`…). **Ojo con la forma de escribirlas:** usan `(select auth.uid()) = user_id`, no `auth.uid() = user_id`. El `select` hace que Postgres lo evalúe una vez por consulta en vez de una vez por fila; sin él, el auditor de rendimiento de Supabase da 8 avisos. La condición es idéntica.

### Las 21 categorías — IDs SAGRADOS, nunca cambiar
`vivienda`, `suministros`, `super`, `comer`, `transporte`, `coche`, `viajes`, `salud`, `telefono`, `suscripciones`, `estudios`, `ropa`, `valencia`, `ocio`, `peluqueria`, `compras`, `regalos`, `mascotas`, `tramites`, `otros`, `sin_clasificar`

- **Nombres de serie neutros desde el 1 dic 2026** (para que sirvan a cualquiera): `vivienda` = Vivienda, `transporte` = Transporte 🚌, `ropa` = Ropa y calzado, `valencia` = Familia y pareja, `peluqueria` = Cuidado personal 💇. Los **ids no cambiaron**. A Alberto se le guardaron sus nombres de antes en `categorias`, así que él los sigue viendo igual; sus amigos ven los nuevos.
- **`compras`** (🛍️ Compras y tecnología), **`regalos`** (🎁) y **`mascotas`** (🐾) se añadieron el 1 dic 2026. Quien no las use, las oculta.

- **`estudios`** (📚, color `#3F7E7A`) se añadió el 3 de julio de 2026.

### Modo oscuro
Toda la paleta vive en variables CSS de `:root`. El modo oscuro se aplica de dos formas: automática (`@media (prefers-color-scheme: dark)` con `:root:not([data-tema="claro"])`) o a mano (`:root[data-tema="oscuro"]`). La elección se guarda en **localStorage del dispositivo**, no en Supabase: es normal querer el móvil en oscuro y el ordenador en claro.

Hay un `<script>` diminuto en el `<head>` que aplica el tema **antes de pintar nada**, para que la app no dé un fogonazo blanco al abrirse en oscuro.

⚠️ **Al añadir estilos nuevos, usar siempre `var(--...)`, nunca un color a pelo**, o esa parte se verá mal en oscuro. Las únicas excepciones legítimas son los colores de las categorías (`CATS_BASE` y `COLORES_CAT`), que son datos, no tema.

### Diseño visual: "Claro Índigo"
- Fondo blanco puro, tarjetas con borde gris suave (`#E5E7EB`).
- Color principal: índigo `#4F46E5`.
- Ingresos en verde (`#16A34A` / fondo `#DCFCE7`), gastos en rojo (`#DC2626` / fondo `#FEE2E2`).
- Fuentes: Fraunces (serif, títulos y números) + Hanken Grotesk (sans, resto).
- Versión de ordenador: media query `@media (min-width: 920px)` con layout de dos columnas. El móvil no cambia.

### Movimientos reembolsables — DECISIÓN IMPORTANTE
Un movimiento puede marcarse como **reembolsable**: en un gasto significa «me lo van a devolver», y en un ingreso «es la devolución de un gasto mío». Los marcados **no cuentan en los totales ni en el desglose por categoría** (`monthGastos()` y `monthIngresos()` los filtran con `esPropio()`), pero **sí siguen apareciendo** en la lista de Movimientos y en el Calendario, con borde discontinuo.

Nació de un problema real: en junio de 2026 Alberto adelantó 56,15 € de la ITV a Verónica y ella se los devolvió; esos 56,15 € inflaban su categoría de coche aunque el dinero volviera. Con esto, adelantar dinero deja de ensuciar las estadísticas.

Los pendientes salen en la tarjeta **💸 Pendiente de cobro** del Resumen, con un ✓ para marcar que ya te lo devolvieron.

### Categorías: se pueden personalizar, pero los IDs son intocables
`CATS_BASE` tiene las 21 de serie. La tabla `categorias` guarda lo que cada usuario cambia encima (nombre, emoji, color, ocultar) y las que crea nuevas; `recalcularCategorias()` mezcla ambas en `CATS`.

**Reglas que no se pueden saltar:**
- Un `cat_id` **nunca** se renombra ni se borra si tiene movimientos: están guardados con ese id.
- Solo se pueden borrar las categorías `propia` que no tengan ningún movimiento. Para el resto, la opción es **ocultarlas**.
- Los selectores usan `catsParaElegir(seleccionada)`, que esconde las ocultas **pero nunca la que está seleccionada**: si no, al editar un movimiento viejo se le cambiaría la categoría sin querer.
- Ocultar una categoría **no borra su presupuesto**: la pantalla de presupuestos solo toca las categorías que ha mostrado.

### Gastos fijos = PREVISIÓN, nunca movimientos — DECISIÓN IMPORTANTE
Los "gastos fijos" (tabla `fijos`, botón *Mis gastos fijos*) **no crean movimientos ni suman en los totales**. Se decidió así el 26 jul 2026 por un motivo concreto: Alberto mete sus datos desde los extractos del banco, y en el extracto **ya vienen** Netflix, Basic-Fit, Cetelem… Si la app los generase por su cuenta, se contarían dos veces (el antiduplicados solo los pillaría si coincidieran en día e importe exactos, y el cobro real no siempre cae el mismo día).

Lo que hacen es responder a «¿cuánto de este mes ya está comprometido?». La función `estadoFijos()` empareja cada cuota con un movimiento real del mes **por importe** (tolerancia de medio céntimo) y va *consumiendo* cada movimiento, para que dos cuotas del mismo importe no se emparejen con el mismo cargo. La tarjeta del Resumen muestra total / ya pasaron / pendiente, y cuánto quedaría cuando pasen las que faltan.

**No cambiar esto a "generar movimientos" sin hablarlo con Alberto.**

### Pestañas de la app
Resumen · Movimientos · Calendario · Evolución · Deudas

- **Resumen:** donut + desglose por categoría (solo gastos, no ingresos).
- **Movimientos:** lista cronológica, con botón de borrado rápido por fila y **buscador**. Con el buscador vacío se ve el mes que estás viendo; en cuanto escribes algo busca en **todos los meses** (por concepto, categoría, cuenta e importe, ignorando acentos: "cafe" encuentra "café"). Al escribir solo se repinta la lista, no la caja, para no perder el foco.
- **Calendario:** cuadrícula del mes con gasto (rojo) e ingreso (verde) bajo cada día; tocar un día abre el detalle. **El fondo de la casilla** es verde (`.positivo`) si ese día los ingresos superan a los gastos, rojo (`.tiene`) si hay gasto y no lo superan los ingresos, y neutro si no hay movimientos.
- **Evolución:** comparación mes a mes, más una tarjeta de **tendencia por categoría** (selector + barras por mes, media y comparación con el mes anterior). Al cambiar de categoría solo se repinta el gráfico. Si el usuario ha configurado una *etapa* en su perfil (nombre + fecha de inicio), separa lo de antes y lo de después; si no la ha configurado, muestra simplemente todos los meses seguidos. **Ya no hay fechas ni ciudades fijas en el código** (antes había una constante con la fecha de mudanza de Alberto, y sus amigos veían textos que no iban con ellos).
- **Deudas:** balance de lo que le deben y lo que debe, con botón de liquidar (✓) sin borrar el histórico.

### Importar extractos desde la app (desde el 1 dic 2026)
Botón **📥 Importar extracto** (antes «Pegar movimientos»). Objetivo: que cualquiera suba el extracto de su banco sin pasar por una IA.
- **Ficheros:** se eligen uno o varios a la vez (PDF, CSV, TXT). Cada fichero lleva su cuenta; «Detectar sola» la busca en el nombre del fichero y en el texto (ignorando espacios: `TradeRepublic` = `Trade Republic`).
- **Todo se lee en el dispositivo.** El lógico vive en el bloque `<script id="importador">` (objeto `Importador`, funciones puras sin Supabase), separado del resto para poder probarlo.
- **CSV de bancos:** detecta separador (`;` `,` tab `|`), codificación (UTF-8 o Windows-1252), líneas previas de datos de cuenta, y columnas por nombre en ES/NL/EN/DE (`SINONIMOS`): fecha, importe con signo, o cargo/abono, o columna «Af Bij». Fechas d/m o m/d (lo deduce). Si no reconoce las columnas, un asistente pregunta cuál es cada una y lo guarda como **plantilla** en `localStorage` (`gastos-plantillas-csv`). Sigue entendiendo el CSV exportado por la propia app.
- **PDF:** con **pdf.js** (Mozilla, `pdfjs-dist@6.5.438`, versión *legacy* para móviles viejos). Se descarga solo al abrir el primer PDF y **se comprueba su huella SHA-256** antes de ejecutarlo (constantes `PDFJS_SHA256`); si se actualiza la versión, hay que poner las huellas nuevas (salen en `https://data.jsdelivr.com/v1/packages/npm/pdfjs-dist@VERSION?structure=flat`). El extractor genérico (`movimientosDesdeLineas`) toma las líneas que empiezan por fecha y acaban en importe; si hay dos importes al final, el último es el saldo. Si el extracto no pone signo, lo deduce de cómo cambia el saldo. PDF escaneado (foto) → avisa.
- **Muestras de bancos** en `muestras/` (está en `.gitignore`, **nunca** se suben ni se mandan fuera; los tests usan copias inventadas con el mismo formato). Ya afinados con muestra real:
  - **Santander PDF** («Listado de movimientos»): 130/130 movimientos. Lee el **titular** («Titular: …») y lo guarda en el dispositivo (`gastos-nombres-propios-<usuario>`); una transferencia **a tu propio nombre** se marca como traspaso. Una «Retrocesión» se empareja con el recibo del mismo importe (±3 días) como anulación. Limpia «Compra …, Ciudad, Tarjeta …», «Nº Recibo», «Transferencia inmediata a favor de», pasarelas con guion bajo (`Paypal_*`, `Zettle_*`).
  - **Trade Republic CSV** («Exportación de transacción»): 258/258. El concepto sale de la columna de nombre (`name`/`counterparty_name`) y si está vacía de `description`; «Interest payment» → «Intereses».
  - **BBVA PDF** (3 dic 2026): 53/53 movimientos. Debajo de cada movimiento va una línea «Fecha valor dd/mm/aaaa …» con el detalle; `unirDetalle` la aprovecha: motivo del Bizum («Bizum · cena»; «Sin concepto» se ignora), acreedor del recibo SEPA (quita la referencia «N 2026…»), quién envía una «Transferencia recibida» y la empresa de la nómina. «Pago con tarjeta» y el nombre propio de los traspasos se ignoran. Limpieza extra: código de país « ES» al final, palabras repetidas («Lugo lugo»), referencias tipo «p123456789» y el apóstrofo mal codificado («Mcdonaldûs» → «Mcdonald's»). «Traspaso a cuenta» ya no se queda en «Cuenta».
  - Pendiente: banco holandés, cuando llegue la muestra.
- **Pegar texto:** formato de la app (`fecha;categoriaId;importe;concepto;tipo`, en cualquier orden), la respuesta CSV de una IA (con o sin ```), o líneas copiadas de la web del banco.
- **Plan B — «Copiar instrucciones para tu IA»:** copia un texto para ChatGPT/Claude con la cabecera `Fecha;Tipo_mov;CategoriaId;Concepto;Importe_EUR` y la lista de categorías **del usuario**. Lo que devuelva se pega y entra por el lector de CSV.
- **Clasificación automática** (`Importador.clasificar`), por orden: 1) reglas del usuario (tabla `reglas`), 2) lo que el usuario puso otras veces a ese comercio (historial, por las 2 primeras palabras del concepto limpio), 3) diccionario de comercios públicos (`DICCIONARIO`: Mercadona, Albert Heijn, Netflix, OVpay…). **Las reglas discretas de Alberto NO van en el diccionario**: las aprende la app de su historial.
- **Revisión:** filtros (para añadir / sin clasificar / posibles duplicados / ya guardados / traspasos y anulaciones / todos), casilla por fila, gasto↔ingreso, cuenta y fecha editables. Al cambiar una categoría ofrece «Aplicar a N parecidos» y «Recordar siempre». Se guarda en tandas de 500; si una tanda falla, dice cuántos se guardaron y deja reintentar el resto.
- **Antiduplicados en dos niveles** (`Importador.marcarDuplicados`): seguro = misma fecha + importe + tipo (cada guardado «caza» solo a uno del lote); **posible** = mismo importe y tipo a ±5 días (sale desmarcado). **Traspasos** entre cuentas propias (gasto en una, ingreso igual en otra a ±3 días, o concepto «traspaso»/«eigen rekening») y **anulaciones** (cargo + devolución del mismo comercio a ±10 días) salen desmarcados.
- **Reglas:** se ven y borran en *Categorías → Reglas de clasificación*.

### Escaneo de tickets/PDF con IA — ELIMINADO (26 jul 2026)
Existió una función para escanear tickets y PDF con la API de Anthropic, pero Alberto decidió NO meter una API key de Anthropic en el navegador (coste y riesgo de que alguien la copie del repo público). Quedó inactiva, luego oculta, y el **26 jul 2026 se borró del todo**: eran unas 200 líneas de código muerto, y el botón *"🔎 Deducir del concepto"* estaba visible pero **siempre fallaba** (llamaba a la API sin clave, y además el navegador lo bloquea por CORS).

Si algún día se quiere recuperar, está en el historial de Git. La forma correcta de hacerlo sería una *Edge Function* de Supabase que guarde la clave en el servidor, nunca en el navegador.

**Flujo de Alberto:** sigue pudiendo mandar el extracto a Claude en una sesión como esta para que lo meta en Supabase (ver «Importar movimientos desde extractos»). Para todos los demás, el camino es **📥 Importar extracto** (sección anterior).

### Crear cuenta desde la app (desde el 5 nov 2026)
El login tiene un enlace *«¿No tienes cuenta? Crea una»* que cambia la misma pantalla al modo registro (`sb.auth.signUp`, email + contraseña de 6+ caracteres). Antes no había registro y Alberto tenía que crear cada usuario a mano en Supabase.
Se eligió la **opción A: registro abierto con confirmación por correo** (Alberto la prefirió a un código de invitación). Riesgos aceptados: cualquiera con el enlace puede crearse cuenta (gasta espacio de la base gratuita) y el plan gratuito manda pocos correos por hora (también afecta a recuperar contraseña).
⚠️ Para que funcione, en Supabase (*Authentication*) debe estar activado el registro (**Allow new users to sign up**) y la URL `https://joruxo.github.io/gastos/` en *Redirect URLs*. Si se desactiva *Confirm email*, la cuenta entra directa sin correo. Si algún día hay abuso, el plan B es el código de invitación.

### Bienvenida y accesibilidad (Fase D, 2 dic 2026)
- **Bienvenida** (`openBienvenida`): 3 pasos opcionales (dónde vives + etapa, tus bancos, cómo meter los gastos: importar extracto o a mano). Sale **una vez por usuario y dispositivo** (`localStorage` `gastos-bienvenida-<usuario>`) y **solo si la cuenta está vacía** (sin movimientos, deudas, ciudad, cuentas ni etapa), así que a Alberto y a sus amigos no les sale. Se marca como vista **al mostrarse** (arreglo del 2 dic 2026, caché `v24`: antes, cerrarla con ✕ o Escape hacía que volviera a salir en cada arranque). Textos escritos con la skill `design:ux-copy`.
- **Login sin parpadeo:** si hay sesión guardada (`sb-gastos-auth`), el `<script>` del `<head>` pone `html.con-sesion` y el login no se pinta mientras arranca; `showLogin()` lo quita. Si Supabase no responde en 8 s, se enseña el login.
- **Accesibilidad:** la hoja inferior es un diálogo (`role="dialog"`, título anunciado, foco dentro, **Escape cierra**, el foco vuelve al cerrar, el fondo queda `inert`); pestañas con `role="tab"` y `aria-selected`; filas y casillas pulsables con teclado (`hacerAccesibles`: `role="button"`, Tab + Intro); etiquetas unidas a su campo; `aria-label` en botones de icono y en el buscador; toast con `aria-live`; foco visible (`:focus-visible`); flechas de mes con zona táctil de 44 px. Revisado con la skill `design:accessibility-review` (tamaños táctiles ≥ 24 px, cumple AA). Pendiente conocido: `--faint` en claro da 4,1:1 (decisión de diseño, ver Fase 4).
- **Al añadir pantallas nuevas:** usar `<h2>` como título de la hoja, `.field` con `<label>` + campo con `id`, y botones con texto o `aria-label`; así el diálogo y las etiquetas funcionan solos.

### Recuperar la contraseña
El login tiene *"¿Has olvidado la contraseña?"*: manda un correo con `sb.auth.resetPasswordForEmail`. Al volver desde el enlace, Supabase lanza el evento `PASSWORD_RECOVERY` y la app muestra la pantalla `#recoveryScreen` para poner una nueva (`sb.auth.updateUser`). **No se deja entrar sin cambiarla**, porque si no el enlace del correo serviría para colarse.

⚠️ **Dos cosas de configuración de Supabase que hay que revisar** (no se pueden hacer desde el código): que la URL `https://joruxo.github.io/gastos/` esté en las *Redirect URLs* permitidas, y que el plan gratuito tiene un límite bajo de correos por hora.

### Otras funciones clave
- **Borrar mes completo:** botón con doble confirmación, borra solo los movimientos del mes que se está viendo.
- **Exportar CSV:** incluye columna de tipo (gasto/ingreso). Es el formato que se vuelve a importar.
- **Copia completa (💾, desde el 1 dic 2026):** descarga un JSON con todo: perfil, movimientos, deudas, fijos, presupuestos, categorías personalizadas y reglas. Es copia de seguridad; no se reimporta desde la app.
- **Modo sin conexión (desde el 1 dic 2026):** cada vez que los datos cargan bien se guarda una copia en `localStorage` (`gastos-copia-<usuario>`). Si al abrir no hay red, se muestra esa copia con una barra «📴 Sin conexión» y no se dejan tocar ajustes ni categorías; los guardados fallan y se deshacen como siempre. Al volver la red se recarga sola. **Cerrar sesión borra la copia** (y el nombre del titular guardado al importar). **Ojo:** si la sesión guardada caducó (más de una hora sin abrir la app), Supabase no puede renovarla sin red y avisa «sin sesión» pero la deja guardada; en ese caso la app también usa la copia (arreglado el 2 dic 2026; antes salía el login). En `tests/app.html`, `sessionStorage` `__caducada=1` simula ese caso. El service worker guarda `supabase-js` para que la app pueda arrancar sin red.
- **Si falla la carga del perfil, categorías, fijos o presupuestos**, avisa, y `savePerfil`/`saveCategoria` se bloquean (`cargaOk`): si no, se escribirían los valores de serie encima de los del usuario.
- **Seguridad:** `supabase-js` va **fijado a `2.120.0` con `integrity` (sha384)**; si se actualiza, cambiar versión y huella en `index.html` **y** la URL en `sw.js`. Hay una **Content-Security-Policy** en el `<head>`: si se añade un servicio externo nuevo, hay que añadirlo ahí o el navegador lo bloqueará. Emoji, color e id de categoría se sanean al cargarlos (`emojiSeguro`, `colorSeguro`, `idCatSeguro`) y los ids se escapan en el HTML.
- **Botón físico de cerrar (✕):** fijo en la esquina superior derecha de la pantalla, visible en cualquier ventana modal (pegar movimientos, escanear, deudas, cuenta...). Se añadió porque en Safari/iPhone el teclado a veces tapa toda la zona de fondo que se usaba para cerrar tocando fuera.
- **Service worker:** `sw.js`, estrategia *network-first* (intenta red primero, cae a caché si falla). Hay que **subir cache version** (`mis-gastos-vN`) cada vez que se despliega un cambio relevante, para forzar que los navegadores descarten la caché vieja. Versión actual: **`v26`**.
- **Carga paginada:** Supabase devuelve como mucho 1.000 filas por consulta. `selectTodo(tabla)` pide `gastos` y `deudas` de 1.000 en 1.000 (ordenado por fecha y luego id). Antes se perdían los movimientos más antiguos sin avisar.
- **Sesión:** `onAuthStateChange` solo recarga los datos si cambia el usuario (`datosCargadosDe`); antes lo descargaba todo cada hora al renovarse la sesión.
- **Si un guardado falla, se deshace en pantalla.** Las funciones de `Storage` (`saveExpense`, `deleteExpense`, `saveDebt`…) devuelven `true`/`false` según si Supabase confirmó. **Quien las llama TIENE que revertir el cambio local cuando devuelvan `false`.** Antes no se hacía y la app mostraba movimientos que en realidad no se habían guardado: al recargar desaparecían. Si se añade una operación nueva, seguir el mismo patrón.
- **Antiduplicados al importar:** ver «Importar extractos desde la app». Compara **al céntimo** (tolerancia 0,005) y cuenta repeticiones dentro del lote: si hubo tres cafés de 0,50 € y solo uno está guardado, deja entrar los otros dos.

### Pruebas
- `tests/index.html` — **55 tests** del `Importador` (fechas, importes, conceptos, clasificación, CSV de ING NL / español / inglés / app / Trade Republic, PDF genérico, de Santander y de BBVA, duplicados, traspasos, transferencias a uno mismo, anulaciones y retrocesiones). Lee el bloque `importador` del propio `index.html`.
- `tests/app.html` — abre la app entera con un **Supabase falso** en memoria (1.500 movimientos, para probar la paginación; `window.__fallarGuardado = true` simula fallos; con `sessionStorage` `__sinRed=1` simula que no hay conexión y `__vacio=1` una cuenta recién creada (para ver la bienvenida); incluye un usuario «veterano» con un nombre de categoría antiguo guardado, para comprobar que lo sigue viendo). No toca datos reales.
- Se abren con un servidor local: `python -m http.server 8765` en la carpeta (está en `.claude/launch.json`) y `http://localhost:8765/tests/`. Con doble clic no funcionan.

## Equipo y hoja de ruta (desde el 1 dic 2026)
Alberto quiere tratar la app como un producto profesional; la **Play Store es una meta futura**, no actual. Plan completo en el historial (1 dic 2026). Roles que se "ponen" en cada cambio: Producto, UX, Frontend, Datos/backend, QA, Seguridad y privacidad, Accesibilidad, Lanzamiento.
- ✅ **Fase A — Cimientos** (paginación, sesión, importes negativos, fechas no ISO, guardado por tandas).
- ✅ **Fase B — Importar fácil** (todo lo de «Importar extractos desde la app»). Santander y Trade Republic afinados con muestras reales (caché `v20`); faltan el banco español grande y el holandés.
- ✅ **Fase C — Robustez y seguridad** (1 dic 2026, caché `v22`), todo hecho: escapar emojis/colores/ids de categoría al pintarlos (hoy van sin escapar en varias vistas), fijar versión + `integrity` de `supabase-js` (hoy `@2` sin fijar), Content-Security-Policy, exportar también deudas/fijos/presupuestos/categorías, avisar si fallan las cargas de fijos/presupuestos/categorías/perfil, modo sin conexión (hoy sin red la app ni arranca porque `supabase-js` no se cachea), pasar a ingreso pierde la categoría (ahora la conserva por si vuelve a gasto), liquidar deuda pone el importe a 0 (ahora conserva el último pendiente). Revisión de seguridad sin hallazgos.
- ✅ **Fase D — Bienvenida y pulido** (2 dic 2026, caché `v23`): bienvenida de 3 pasos, nombres de categoría neutros, accesibilidad y login sin parpadeo. Ver «Bienvenida y accesibilidad».
- 💤 **Fase E — Tienda (futuro):** política de privacidad, borrar cuenta desde la app (obligatorio en Play Store; `gastos`/`deudas` no tienen FK a `auth.users`), iconos maskable en índigo (los actuales son de la paleta verde vieja), `id`/capturas en el manifest, dominio propio (GitHub Pages en subcarpeta no admite `assetlinks.json`), plan de pago de Supabase y SMTP propio, idiomas/moneda, empaquetado TWA. IA en servidor para bancos raros.

## Reglas de clasificación de movimientos bancarios
Cuando se procesan extractos del banco (Santander de Alberto, u otros bancos de sus amigos):

| Concepto | Categoría |
|---|---|
| Basic-Fit | `suscripciones` |
| Claude Pro (~22€, cargo de Google Play) | `suscripciones` |
| Netflix | `suscripciones` |
| Financiación del Banco Sabadell (reparación de su coche financiado) | `coche` |
| Tienda Action | `suministros` |
| TGSS / Seguridad Social | `tramites` |
| Endesa | normalmente se ignora (lo paga la familia en España), salvo que el extracto confirme que lo paga él |
| OVpay / códigos "Nlov..." | `transporte` (transporte público holandés) |
| Prefijos de pasarela antes de un asterisco (CCV\*, SUMUP\*, BCK\*, GOC\*, NYX\*, PAYPAL\*) | el comercio real va DESPUÉS del asterisco |

**Nota de privacidad:** existen una o dos reglas de clasificación adicionales que Alberto prefiere mantener discretas y que **nunca deben escribirse en ficheros del repositorio** (ni en este CLAUDE.md, ni en README, ni en el código). Si Alberto las menciona en una sesión, aplícalas solo de palabra para esa sesión, sin documentarlas por escrito en el proyecto.

## Un solo repositorio para todos
Antes había 4 repos separados (uno por persona), todos con código idéntico salvo la `storageKey`. Se unificaron en **un único repo `gastos`** el 3 de julio de 2026, porque:
- Todos apuntaban al mismo Supabase y cada persona entra con su cuenta (RLS separa los datos), así que **una sola app sirve para los 4**.
- Se mantiene y despliega **una sola vez** (antes había que replicar cada cambio 4 veces).

**Cómo entra cada persona:** abre https://joruxo.github.io/gastos/ y hace login con su email/contraseña. Sus datos ya estaban en Supabase, no se pierde nada.

### Los 4 repos viejos → redirecciones
`gastos-Joruxo`, `gastos-Noel-`, `gastos-david`, `gastos-veronica` ya no llevan la app: su `index.html` es una **página de redirección** a `https://joruxo.github.io/gastos/`, y su `sw.js` es un **service worker que se autodesinstala** (borra su caché, se da de baja y recarga) para que las apps ya instaladas salten solas a la nueva. No hay que volver a tocarlos.

### Convenciones de mantenimiento del repo
- **Usuario de GitHub:** la grafía correcta es **`JoRuXo`** (con mayúsculas). El remoto debe apuntar a `https://github.com/JoRuXo/gastos.git`. Si aparece el aviso "This repository moved", el remoto está mal escrito en minúsculas; corregir con `git remote set-url`.
- **`.gitattributes`:** con `* text=auto eol=lf` (+ `*.png binary`). Fija finales de línea en **LF** y evita el aviso de CRLF en Windows. No quitarlo.
- **`.gitignore`:** bloquea basura del sistema (`Thumbs.db`, `.DS_Store`, etc.).
- **Identidad de git al commitear:** nombre `Noel`, email `JoRuXo@hotmail.com`.

## Importar movimientos desde extractos (automático)
Alberto puede mandar un extracto y decir «mételos»: Claude inserta los movimientos **directamente en Supabase, solo en la cuenta de Alberto** (cada usuario tiene sus filas separadas por `user_id`; los amigos no se ven afectados jamás).

**Sus dos bancos (desde julio 2026):** Santander (PDF «Listado de movimientos») y **Trade Republic** (CSV «Exportación de transacción»). Ambos van a la misma cuenta de la app; no hay campo de banco.

Reglas:
- **Antiduplicados obligatorio:** saltar lo que ya exista con misma fecha+importe. **Pero no basta:** Alberto a veces apunta gastos a mano con **fecha distinta a la del banco**, así que hay que listar sus apuntes del rango y cruzarlos también por importe en una ventana de ±5 días.
- **Traspasos entre sus propias cuentas:** una transferencia que sale del Santander aparece como ingreso en Trade Republic. Excluir **los dos lados** o salen gasto e ingreso fantasma.
- **Excluir** además: retrocesiones, anulaciones (netear con su cargo gemelo), y Endesa + reembolsos de luz de la familia.
- **Ingresos** → `kind='ingreso'` (la app los pone en `otros`). Sueldos y transferencias de familia = ingreso.
- **Categorías:** respetar los criterios habituales de Alberto (algunos son discretos y NO se documentan aquí; ver nota de privacidad). Ante una categoría dudosa, dejarla en `sin_clasificar` o preguntar.
- **Cruzar transferencias grandes a personas con la tabla `deudas` antes de darlas por gasto normal.** Un envío de dinero a alguien puede ser en realidad el abono de una deuda pendiente (`select * from deudas where user_id=... and settled=false`). Si coincide, no se mete como gasto: se resta del importe de la deuda (o se liquida si la cubre entera).
- **Dinero movido a una cuenta externa que no está en `perfiles.cuentas`** (Alberto tiene alguna más, fuera de Santander/Trade Republic) puede ser: (a) dinero que sigue siendo suyo y solo cambia de sitio (colchón, pago futuro ya previsto) → se excluye igual que un traspaso interno, no es gasto; o (b) una inversión de verdad → sí es gasto, categoría `inversiones`. Preguntar cuál de las dos es si no está claro.
- Al terminar, dar un resumen de lo insertado y avisar de los apuntes dudosos para que Alberto los confirme.

## Si la app deja de funcionar: Supabase se pausa solo
El proyecto Supabase es de plan gratuito y **se pausa tras ~2 semanas sin actividad**; mientras está pausado **la app no funciona para nadie** (ni Alberto ni sus amigos pueden entrar). Pasó el 26 jul 2026.

Se arregla reactivando el proyecto (`restore_project`): es gratis, no se pierde nada y tarda 2-4 minutos. Para prevenirlo, basta con abrir la app cada una o dos semanas.

## Cómo desplegar cambios
1. Editar `index.html` (y `sw.js` si se sube versión de caché).
2. Commit y push a la rama `main` del repo `gastos`.
3. GitHub Pages publica automáticamente en 1-2 minutos.
4. Si no se ven los cambios, hacer Ctrl+Shift+R (recarga forzada) — y si persiste, comprobar que se subió también el `sw.js` con la versión de caché incrementada.

## Cómo trabajar conmigo en este proyecto (reglas permanentes)
- **Trabajo en automático (desde 26 jul 2026).** Alberto tiene los permisos en modo automático y no quiere ir autorizando paso a paso: haz los `commit` y `push` sin pedir confirmación. **Pero enséñale siempre después un resumen de lo que cambió** (un `git diff --stat` o las líneas clave); revisar los cambios es lo que ha cazado errores de verdad, como los dos gastos duplicados del 26 jul. **Sigue preguntando antes** de algo irreversible (borrar apuntes, borrar repos) o de cualquier cosa que toque los datos de sus amigos.
- **Supabase directo:** por defecto no ejecutes SQL ni cambies tablas/usuarios por tu cuenta. **Excepción autorizada (3 jul 2026):** importar movimientos desde un PDF de extracto a la cuenta de Alberto cuando él mande el PDF y diga «mételos» (ver sección «Importar movimientos desde extractos (automático)»). Cualquier otra operación en Supabase, solo si la pide explícitamente en el momento.
- **Nunca cambies** los IDs de categoría, el `SUPABASE_URL`/`SUPABASE_KEY`, ni el modelo de IA fijo, sin confirmación explícita.
- Si algo te parece arriesgado o ambiguo, pregúntame antes de actuar, no asumas.
- **Mantén este `CLAUDE.md` siempre al día.** Cada vez que tomemos una decisión, cambie cómo quiero las cosas, te cuente una idea, o hagamos una mejora/limpieza relevante, **actualiza este fichero** (la sección que corresponda y el "Historial de decisiones") para que el proyecto tenga memoria escrita de todo. No hace falta que me lo preguntes cada vez: hazlo como parte natural del trabajo y, al final, súbelo cuando yo confirme.

## Historial relevante de decisiones
- Se migró de `localStorage` a Supabase para sincronizar entre dispositivos.
- Se rediseñó la paleta de colores varias veces hasta llegar a "Claro Índigo" (fondo blanco, índigo, verde/rojo para ingresos/gastos).
- Se añadió Calendario, Evolución y Deudas como pestañas nuevas.
- Se añadió un botón físico de cerrar en los modales tras detectar un problema de navegación en Safari/iPhone.
- Se decidió explícitamente NO activar el escaneo automático de PDF/tickets vía API de Anthropic en el navegador, para evitar coste y riesgo de exposición de la clave en el repo público.

### 22–23 jun 2026
- **Aislamiento de sesión:** cada repo guardaba su login con una `storageKey` propia (luego, al unificar, se pasó a una única `sb-gastos-auth`).
- **Arreglos de bugs** (caché `v11`):
  - "Borrar movimientos del mes" fallaba en meses que no tienen 31 días (generaba una fecha imposible que Supabase rechazaba). Ahora usa el último día real del mes.
  - El botón "Entrar" del login podía quedarse colgado en "Entrando…" si fallaba la conexión; se añadió un `.catch`.
  - El detalle de día del Calendario acumulaba escuchadores de clic; se movió a un único escuchador en `wire()`.
  - Se ocultó el botón de escaneo (ver sección de Escaneo).
- **Higiene de repos:** se corrigieron las direcciones remotas a la grafía `JoRuXo`, y se añadieron `.gitattributes` (LF) y `.gitignore`.

### 3 jul 2026
- **Categoría nueva `estudios`** (📚, `#3F7E7A`) añadida al array `CATS`.
- **Unificación a un solo repositorio:** se creó el repo `gastos` (URL `https://joruxo.github.io/gastos/`) como app única para las 4 personas. Cada uno entra con su cuenta (RLS separa datos). Los 4 repos viejos pasan a ser redirecciones con service worker autodesinstalable. Caché subida a `v12`. `storageKey` unificada a `sb-gastos-auth`.

### 26 jul 2026
- **El proyecto Supabase se había auto-pausado** por 3 semanas sin uso y la app estaba caída; se reactivó. Ver sección «Si la app deja de funcionar».
- **Tarea automática anti-pausa:** `.github/workflows/mantener-despierta.yml` consulta la base de datos a diario (y avisa por email si falla), con un commit mensual a `.keepalive` para que GitHub no desactive la tarea por inactividad del repo.
- **Redirecciones aplicadas a los 4 repos viejos** (ya estaban descritas arriba; se ejecutaron este día). Cada uno lleva ahora la página de redirección y el service worker autodestructivo. El `CLAUDE.md` de `gastos-Joruxo` se sustituyó por un aviso de repo retirado.
- **Alberto abrió cuenta en Trade Republic**: ahora manda dos extractos (Santander PDF + Trade Republic CSV). Se documentaron las dos trampas nuevas del antiduplicados (fechas manuales distintas a las del banco, y traspasos entre sus propias cuentas).

#### Fase 1 de mejoras (26 jul 2026) — caché `v13`
Auditoría del código y arreglo de todo lo roto. Alberto confirmó que la app es **de uso personal y para amigos**; la Play Store queda como dirección futura, no como objetivo actual.
- **La app ya no le habla solo a Alberto.** Se creó la tabla `perfiles` y se quitaron la ciudad, la fecha de mudanza y el nombre del manifest (`"Mis Gastos - Aalsmeer"`), que eran suyos y los veían sus tres amigos.
- **Si falla el guardado, se deshace en pantalla** (ver «Otras funciones clave»). Era el bug más grave: la app daba por guardado algo que no lo estaba.
- **Antiduplicados arreglado**: al céntimo y contando repeticiones.
- **Recuperar contraseña**: antes, si un amigo la olvidaba, había que resetearla a mano en Supabase.
- **Borradas ~200 líneas de código muerto** del escaneo con IA, incluido un botón visible que siempre fallaba.
- **8 políticas RLS optimizadas** con `(select auth.uid())`: el auditor pasó de 8 avisos a 0.
- **Colores del manifest corregidos**: eran de la paleta verde antigua, así que la pantalla de carga salía verde y luego saltaba a blanco.
- Todo verificado con una prueba de integración (Supabase falseado) que recorre las 5 pestañas, los guardados que fallan y el pegado de movimientos.

#### Fase 2 de mejoras (26 jul 2026) — caché `v14`
Cuatro funciones nuevas. Ninguna toca el flujo de importar extractos, que sigue igual.
- **Cuenta / banco en cada movimiento.** Cada usuario define sus cuentas en *Mi cuenta* (campo `perfiles.cuentas`); si no define ninguna, el selector no aparece y la app se comporta como antes. Al pegar un extracto se elige la cuenta **una vez para todo el lote** (un extracto es siempre de un banco). Sale también en el CSV. Los 338 movimientos que ya existían se rellenaron: 316 Santander y 22 Trade Republic, deducido de qué extracto vino cada uno.
- **Gastos fijos (previsión).** Ver la sección «Gastos fijos = PREVISIÓN».
- **Presupuesto por categoría.** Límite mensual, tarjeta en Resumen con barra por categoría (verde / ámbar al 80% / rojo al pasarse) y aviso de en cuántas te has pasado. Solo aparece si hay al menos un límite puesto.
- **Buscador en Movimientos.** Ver la descripción en «Pestañas de la app».

#### Fase 3 de mejoras (26 jul 2026) — caché `v15`
- **Movimientos reembolsables.** Ver su sección. Sustituyó a la idea de «enlazar Deudas con movimientos»: se planteó eso, pero el problema real de Alberto no era que estuvieran desconectadas, sino que el dinero adelantado le ensuciaba las categorías.
- **Categorías gestionables** desde la app (botón *Categorías*). Ver su sección. Esto resuelve además que las etiquetas fueran personales de Alberto: ahora cada uno se las renombra.
- **Importar CSV**, dentro de *Pegar movimientos*. Pasa por la misma pantalla de revisión con antiduplicados. Entiende los CSV antiguos (sin `CategoriaId`, `Cuenta` ni `Reembolsable`), mapea las categorías por id o por nombre, detecta el separador (`;` o `,`) para no partir los importes con coma decimal, aguanta saltos de línea de Windows y avisa sin romperse si el fichero no vale.
- **Modo oscuro.** Ver su sección. Se convirtieron 73 colores escritos a pelo en variables. Contraste medido: 14,5:1 en oscuro y 17,7:1 en claro.

**Qué NO se hizo, y por qué:** estaba apuntado «cargar los movimientos por rango de fechas» como mejora de rendimiento. Se descartó porque **rompería el buscador**, que necesita todos los meses en memoria para buscar en el histórico. Con 338 apuntes sobra de largo; retomarlo solo si algún día son muchos miles, y entonces habrá que rediseñar la búsqueda para que consulte a Supabase.

#### Fase 4 de mejoras (26 jul 2026) — caché `v16`
- **Aviso de cuotas próximas.** En la tarjeta de gastos fijos, las pendientes se ordenan por proximidad y las que caen en 7 días llevan una pastilla («hoy», «mañana», «en 3 días»), con un resumen de cuánto suman. `diasHastaCuota()` devuelve `null` si estás mirando un mes que no es el actual, porque ahí un «en 3 días» no significaría nada; y ajusta el día 31 en meses de 30.
  ⚠️ Es un aviso **dentro de la app**, no una notificación del móvil. Para eso harían falta Web Push, claves VAPID y un servidor que las envíe (una Edge Function con cron). Se puede hacer, pero es otro proyecto.
- **Tendencia por categoría** en Evolución.
- **Reordenar categorías** con botones ▲▼ (no arrastrar: en móvil es mucho más fiable). Usa la columna `orden`, que ya existía sin usar. Al mover se reasigna el orden a todas y se guardan solo las que cambian; si falla el guardado, se revierte.
- **Corrección de contraste.** Se midieron los colores de texto y dos no llegaban al mínimo legible (4,5:1):
  - El ámbar de las pastillas y de los presupuestos al 80% daba 3,1:1 sobre blanco → se oscureció a `#B45309` (5,0:1).
  - El gris `--faint` daba 2,5:1 en claro y 3,8:1 en oscuro. En oscuro se subió a `#8A929E` (5,6:1, pasa). En claro se subió de `#9CA3AF` a `#767E8A` (2,5 → 4,1:1): **no llega al 4,5 a propósito**, porque para lograrlo habría que dejarlo igual que `--muted` y se perdería un nivel de la jerarquía visual. Si algún día se prioriza la accesibilidad estricta sobre el diseño, el valor sería `#6D7581`.
- Se corrigió que la pestaña **Evolución** seguía contando los movimientos reembolsables, que sí se excluían en el resto de la app.

**Ideas para más adelante:** adjuntar foto del ticket a un movimiento (Alberto lo dejó aparcado el 26 jul 2026) · notificaciones reales al móvil con Web Push.

### 28 ago 2026
- **Nueva categoría `inversiones`** (📈, `#4E8FA8`), creada como categoría propia vía la tabla `categorias` (igual que si se creara desde la app). Ahí van las transferencias a sus brokers/inversión cuando el dinero sale de verdad de sus cuentas de banco. Alberto adelantó que más adelante añadirá un apartado propio de Inversiones con el detalle de dónde invierte y cómo lo diversifica.
- **Import de agosto:** 114 movimientos nuevos (Santander + Trade Republic), con 3 correcciones tras revisión: (1) una transferencia a una persona resultó ser el abono de una deuda pendiente — se quitó de `gastos` y se restó de la `deuda` en vez de contarla como gasto; (2) dos traspasos a una cuenta externa (fuera de `perfiles.cuentas`) eran inversión real → categoría `inversiones`; (3) otro traspaso a esa misma cuenta externa era solo dinero aparcado para un pago futuro, no gasto → excluido, igual que un traspaso interno.
- **Calendario con días en verde.** Si en un día los ingresos superan a los gastos, la casilla se pinta de verde (clase `.positivo`, usa `--income-soft` / `--income-border`). Antes cualquier día con algún gasto salía rojo, aunque ese día hubiera entrado un sueldo. Caché `v17`. Commit `11b9f30`.
- **La carpeta local no tenía `.git`** (venía de un ZIP). Se inicializó y se enlazó con `origin` (`https://github.com/JoRuXo/gastos.git`). Ese commit salió con autor `JoRuXo` en vez de `Noel`; se dejó tal cual (corregirlo exigiría `push --force`). Los commits siguientes usan `Noel`.

### 31 oct 2026
- **Alberto pasa a trabajar con Axis** (su IA propia, en su ordenador) en vez de Claude Code. Se preparó un ZIP de traspaso con todo el contexto (ver `contexto/CONTEXTO-AXIS.md` dentro del ZIP). Este `CLAUDE.md` sigue siendo la fuente de verdad de las reglas del proyecto.
- **Esquema de Supabase verificado en vivo** (31 oct 2026, solo metadatos): coincide con lo documentado salvo `categorias.updated_at` (faltaba aquí). Las 6 tablas tienen RLS y 4 políticas cada una; `gastos` y `deudas` **no** tienen clave foránea a `auth.users` (las otras cuatro sí); hay dos índices propios: `fijos_user_idx` y `gastos_reembolsables_idx` (parcial: solo reembolsables pendientes). No hay funciones ni triggers propios en `public`. En ese momento `deudas`, `fijos` y `presupuestos` estaban **vacías**.

### 5 nov 2026
- **Registro desde la app** (opción A, caché `v18`). Ver «Crear cuenta desde la app». También el login avisa con un mensaje propio si falta confirmar el email.

### 1 dic 2026 — «app profesional», Fases A y B (caché `v19`)
- Alberto pidió organizar la app como un producto profesional, con la Play Store como meta futura. Se hizo una auditoría completa y la hoja de ruta (sección «Equipo y hoja de ruta»).
- **Problema que lo motivó:** su novia, para meter meses de gastos, tenía que pasar el PDF del banco por ChatGPT, convertirlo al formato de la app y pegarlo.
- **Decisiones de Alberto:** lector de PDF **gratis en el dispositivo** (sin IA por ahora); si algún día hay IA, puede ser un modelo actual de Claude; prioridad nº 1 importar fácil; Play Store a futuro; bancos a cubrir: Santander, Trade Republic, un banco español grande y uno holandés (muestras «más adelante»).
- **Hecho:** botón 📥 Importar extracto (PDF/CSV/texto, varios ficheros a la vez), clasificación automática con aprendizaje del historial y reglas, revisión con filtros, duplicados seguros/posibles, traspasos y anulaciones, instrucciones copiables para la IA de cada uno, carga paginada (límite de 1.000 filas de Supabase), arreglos de `parsePasted` (un importe negativo se convertía en 2026; fechas no ISO pasaban a hoy), CSV exportado protegido contra fórmulas de Excel, pruebas en `tests/`.
- **Tabla `reglas` creada** el mismo día desde el SQL Editor (en el navegador integrado, con Alberto con la sesión iniciada), porque el conector de Supabase de Claude está en otra cuenta. Comprobado: RLS activo y sus 4 políticas.
- **Afinado con muestras reales** (caché `v20`): Alberto dejó en `muestras/` su extracto de Santander (PDF) y de Trade Republic (CSV). Se leen enteros (130 y 258 movimientos), con conceptos limpios, transferencias a su propio nombre como traspaso y retrocesiones emparejadas con su recibo. 5 tests nuevos con datos inventados del mismo formato.
- **Recategorización de los `sin_clasificar` de Alberto** (con su visto bueno, por el SQL Editor): 82 de 104 pasaron a su categoría siguiendo su propio historial; después, con sus respuestas: los Bizums a amigos → `ocio` (7); 4 transferencias a su propio nombre eran **traspasos Santander ↔ Trade Republic** y se quitaron de `gastos`; un envío de 250 € era el abono de una deuda que **ya se había restado** de `deudas` en agosto, así que también se quitó (estaba contado dos veces). Quedan 10 comercios desconocidos en `sin_clasificar` hasta que él diga qué son.
- **Skills del proyecto** en `.claude/skills/`: `entregar-cambio` (lista de comprobación antes de cada subida) y `categorizar-movimientos` (cómo clasificar sus movimientos en Supabase). Alberto pidió usar todas las skills útiles en las siguientes fases y crear las que falten.
- **Fase C completa** (caché `v22`): ver «Otras funciones clave» (copia completa, modo sin conexión, avisos de carga, seguridad) y la hoja de ruta.
- **Revisión de pendientes:** README al día (decía 17 categorías, no mencionaba importar extractos y prometía que la app abre sin conexión, que aún no es cierto) y `.dockerignore` excluye `muestras/`.
- **Categorías para todo el mundo** (aprobado por Alberto, caché `v21`): renombrar «Valencia y pareja» → Familia y pareja, «Bici y transporte» → Transporte, «Habitación / Vivienda» → Vivienda, «Peluquería» → Cuidado personal, «Ropa y cuidado» → Ropa y calzado; añadir Compras y tecnología, Regalos y Mascotas; no quitar ninguna. A Alberto se le guardaron sus nombres actuales en `categorias` antes de publicar (sus amigos sí ven los nuevos). El diccionario conoce ya comercios de las nuevas (MediaMarkt, Amazon, Coolblue, Zooplus, Kiwoko, Sephora…).

### 2 dic 2026 — auditoría completa (caché `v24` y `v25`)
- Alberto pidió revisar que todo estuviera terminado y bien hecho. Se leyó el código entero y se probó en la app de prueba.
- **Arreglado:** la bienvenida volvía a salir si se cerraba con ✕ o Escape (`v24`); **el modo sin conexión no funcionaba si la sesión había caducado** (lo normal al abrir la app tras horas sin usarla: salía el login en vez de la copia); el detalle de un día del Calendario usaba índigo para gastos e ingresos (ahora rojo/verde); buscar «12,50» no encontraba un importe de 12,5; botones y casillas sin nombre para lectores de pantalla (✓ de «pendiente de cobro», límites de presupuesto, colores de categoría); cerrar sesión ahora borra también el nombre del titular guardado en el dispositivo; README y referencias de este fichero.
- **Lección para las pruebas:** abrir `http://localhost:8765/` registra el service worker de la app en localhost y puede servir ficheros viejos a las pruebas. Antes de probar, darlo de baja (ver skill `entregar-cambio`).
- **Sin probar todavía:** la app publicada con cuentas reales, un móvil real, y bancos distintos de Santander y Trade Republic.

### 3 dic 2026 — lector afinado para BBVA (caché `v26`)
- Alberto pasó el PDF del BBVA de su novia (en `muestras/`, nunca se sube). El lector ya sacaba los 53 movimientos con importe y fecha bien, pero los conceptos salían pobres («Bizum», «Pago de adeudo directo sepa»). Ahora usa la línea «Fecha valor» de detalle (ver «Muestras de bancos»). Test nuevo con datos inventados (55 en total).
- **Sus movimientos NO se metieron en Supabase**: es otra usuaria; los importa ella desde 📥 Importar extracto.
- Diccionario: «vending» → `comer`.
