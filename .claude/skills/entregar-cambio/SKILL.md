---
name: entregar-cambio
description: Lista de comprobación para entregar cualquier cambio de la app Mis Gastos (index.html, sw.js, tests). Úsala siempre antes de hacer commit y push en este repo, al terminar una fase o un arreglo.
---

# Entregar un cambio de Mis Gastos

Sigue estos pasos en orden. No te saltes ninguno: cada uno ha cazado un error real alguna vez.

1. **Sintaxis:** `node comprobar-sintaxis.js` → todo `OK`.
2. **Tests del importador:** arranca el servidor `gastos-local` (`.claude/launch.json`) y abre
   `http://localhost:8765/tests/index.html?v=<n>` (cambia `v` para saltar la caché). Debe salir «Todo bien».
   Si tocaste el importador, añade un test nuevo con **datos inventados**.
3. **App entera con Supabase falso** (si tocaste pantallas o guardados): `http://localhost:8765/tests/app.html`.
   Prueba también con `window.__fallarGuardado = true` en el iframe: el cambio debe deshacerse en pantalla.
4. **Móvil y modo oscuro:** viewport 375 px y tema oscuro. Colores nuevos solo con `var(--...)`.
5. **Privacidad (repo público):** antes del commit,
   `git diff | grep -in '<nombre real>\|IBAN\|ES[0-9][0-9] '` y revisa que no se cuele ningún dato de
   `muestras/` (extractos reales) ni las reglas discretas de clasificación de Alberto. `muestras/` nunca se añade.
6. **Caché:** si el cambio llega al usuario, sube `CACHE` en `sw.js` (`mis-gastos-vN` → `vN+1`).
7. **CLAUDE.md:** actualiza la sección que corresponda, la versión de caché, el número de tests
   y añade una línea al «Historial relevante de decisiones» con la fecha.
8. **Commit y push** sin pedir permiso (Alberto lo autorizó), con identidad
   `git -c user.name=Noel -c user.email=JoRuXo@hotmail.com commit`, mensaje en español y la línea
   `Co-Authored-By` que indique el sistema.
9. **Resumen a Alberto**, en español sencillo: `git diff --stat` del commit + 3-5 frases de qué cambia para él,
   qué está comprobado y qué no (p. ej. «no lo he probado en la app publicada»).

Pregunta **antes** si el cambio borra datos, toca Supabase (salvo lo autorizado en CLAUDE.md),
afecta a lo que ven sus amigos, o cambia IDs de categoría, `SUPABASE_URL`/`SUPABASE_KEY`.
