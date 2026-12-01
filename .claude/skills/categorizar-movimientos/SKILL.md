---
name: categorizar-movimientos
description: Cómo revisar y categorizar movimientos de Alberto en Supabase (los que están en sin_clasificar, o los de un extracto nuevo que pide «mételos»). Úsala cuando haya que clasificar, recategorizar o importar movimientos reales.
---

# Categorizar movimientos de Alberto

## Acceso
- El conector de Supabase de Claude está en **otra cuenta**: no sirve. Se usa el **SQL Editor** del proyecto
  `zlsuswrmzyecktkiwymi` en el navegador integrado, con Alberto con la sesión iniciada.
  **Nunca** tocar el proyecto «albertorc.verdnatura».
- En el SQL Editor `auth.uid()` está vacío. Localiza a Alberto sin escribir su id a mano:
  `with yo as (select user_id from perfiles where cuentas @> '{Santander,"Trade Republic"}' and ciudad='Aalsmeer')`.
- Para leer muchos resultados, junta las filas en una sola celda con `string_agg(..., E'\n')` y léela del DOM
  (`[role=gridcell]`): la tabla de resultados solo pinta 100 filas.
- Solo filas de Alberto. **Jamás** leer ni cambiar datos de sus amigos.

## Criterio
1. **Imita su historial:** antes de proponer, saca por categoría ejemplos de conceptos que él ya clasificó
   (`group by category_id` con `string_agg(distinct note)`) y sigue ese criterio, aunque no sea el «de libro».
2. Reglas públicas: las de la tabla de CLAUDE.md («Reglas de clasificación de movimientos bancarios»).
3. Reglas discretas: existen; **no se escriben en ningún fichero**. Se deducen de su historial y se proponen
   solo en el chat de la sesión.
4. Transferencias a su propio nombre o a cuentas fuera de `perfiles.cuentas`: no son gasto normal.
   Preguntar si es traspaso (se excluye) o inversión (`inversiones`). Envíos a personas: cruzar con `deudas`.
5. Si no está claro → se queda en `sin_clasificar` y se pregunta.

## Flujo
1. Lista los `sin_clasificar` (fecha, importe, cuenta, concepto).
2. Propón la categoría de cada uno en una tabla agrupada por categoría, marcando los dudosos.
3. **Espera el visto bueno de Alberto.** Luego aplica con un único `update ... where id in (...)`
   por categoría, siempre con `and user_id=(select user_id from yo) and category_id='sin_clasificar'`.
4. Comprueba con un `count(*)` antes/después y dale un resumen de lo cambiado.
