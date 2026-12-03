# Análisis del MVP de GAMAC

**Enfoque:** pequeños agricultores que necesitan registrar lo que ya ocurre en su campo, aunque no tengan mapas, planillas ni equipo digitalizado.

## Evaluación

GAMAC ya tiene una base útil para un MVP: registro con correo verificado, creación de campos, cuaderno de labores, carga de cuarteles, importación de archivos, resumen de actividad y control de acceso por campo. La mayor ventaja frente a una herramienta pensada para empresas es que permite empezar con información incompleta y completar el campo gradualmente.

El riesgo principal es que el onboarding original presenta demasiados conceptos antes de que la persona vea un resultado. Un agricultor debería poder entrar, probar con información concreta y luego reemplazar o completar esos datos a su ritmo. El mapa, la superficie y el equipo no deben ser requisitos para anotar una labor.

## Cambios implementados en esta revisión

- **[HECHO · P0] Demo real por cuenta:** el botón del dashboard crea un campo de ejemplo privado en Supabase, con cuatro cuarteles, geometrías, cinco apuntes, dos muestreadores de ejemplo y asignaciones. Se reutiliza el mismo campo si la persona vuelve a pulsar el botón; no se insertan datos al visitar la página.
- **[HECHO · P0] Archivos que corresponden al demo:** KML, GeoJSON, CSV y Excel de cuarteles, además de CSV y Excel de muestreadores. El ejemplo del onboarding se puede cargar de inmediato para revisar mapa y planilla; en el cuaderno quedan disponibles para descargar o reemplazar por archivos propios.
- **[HECHO · P0] Importar lista de muestreadores:** lectura de CSV/Excel, vista previa, detección de correos repetidos y avisos por códigos de cuartel que no existen. Se puede sumar al crear el campo o desde el cuaderno; en el segundo caso se guarda inmediatamente.
- **[HECHO · P0] Carga de archivos propios:** se mantiene la carga de KML/GeoJSON y Excel/CSV, con revisión de códigos y mapeo de columnas existente.

## Faltantes ordenados por prioridad

### P0 · Antes de invitar agricultores al piloto

- **[P0] Aplicar la migración nueva en Supabase.** El botón demo requiere `20261203000300_demo_gamac.sql`. Si la base se instala desde cero, ejecutar `supabase/gamac_nuevo_proyecto.sql` actualizado. La aplicación no puede crear el demo hasta que exista la función.
- **[P0] Recorrer el proceso con datos del piloto.** Confirmar alta, confirmación de correo, inicio de sesión, creación del primer campo, demo, carga propia, guardado y retorno al cuaderno en el proyecto Supabase y en el dominio de producción.
- **[P0] Comprobar el comportamiento de los correos de equipo.** GAMAC prepara invitaciones, pero no envía automáticamente un correo ni activa cuentas de terceros; explicar ese paso junto al flujo.
- **[P0] Poner límites claros a la interpretación del análisis.** El resumen actual describe actividad y faltantes de registro; no evalúa sanidad, rendimiento ni necesidades de riego. Mantener esa diferencia visible.

### P1 · Para el primer ciclo de uso real

- **[P1] Edición y corrección directa del campo.** Debe ser sencillo corregir región, comuna, cultivo y nombre sin rehacer el registro.
- **[P1] Vincular apuntes a cuarteles reales.** `field_entries.block_label` es texto libre. Un selector ligado a `blocks` evita códigos inconsistentes y permite análisis fiable por cuartel.
- **[P1] Definir reemplazo, mezcla y eliminación de importaciones.** Hoy la carga combina datos por código; falta una explicación previa de qué se conserva, actualiza o deja sin cambios, además de corregir/eliminar un cuartel retirado.
- **[P1] Recuperación de datos sencilla.** La descarga del cuaderno en CSV existe; conviene incluir también cuarteles, equipo, fechas de respaldo y una forma visible de exportar el campo completo.
- **[P1] Manejar fallos de sincronización con claridad.** La cola sin conexión ayuda, pero hay que mostrar qué apuntes siguen pendientes, permitir reintento y evitar que la persona pierda texto ante un fallo.
- **[P1] Gestión del ciclo de vida del campo.** Añadir renombrar, archivar o borrar con confirmación y explicar qué pasa con apuntes, invitaciones y mapas asociados.

### P2 · Después de validar el uso

- **[P2] Recomendaciones agronómicas con datos verificables.** Para pasar de métricas descriptivas a sugerencias de manejo hacen falta datos de clima, cultivo y temporada con fuente y fecha visibles, más revisión de un profesional local.
- **[P2] Operación con conectividad rural irregular.** Probar con teléfonos de gama baja, pantalla pequeña, cobertura intermitente y carga de mapas pesados; documentar tamaños, progreso y reanudación.
- **[P2] Accesibilidad y lenguaje del campo.** Validar vocabulario por zona, formularios con teclado, tamaño de controles y errores que indiquen cómo reparar una planilla.
- **[P2] Ajustes locales y unidades.** Confirmar formatos de fecha, coma decimal, unidades de superficie/producción y especies prioritarias con agricultores del piloto.

## Etiquetado recomendado en producto

- **Obligatorio:** cuenta, nombre de campo, región y comuna.
- **Opcional para empezar:** cultivo, cuarteles, mapa, planilla, superficie, datos técnicos y personas de apoyo.
- **Demo:** etiqueta persistente **“Campo de ejemplo”**. Sus filas ilustrativas sirven para explorar pantallas y archivos; no representan mediciones ni recomendaciones reales.
- **Análisis:** usar **“Resumen de actividad”** mientras los datos sean reglas descriptivas. Reservar “diagnóstico” para cuando haya criterios agronómicos validados y comunicados.
- **Cargas:** separar los pasos con lenguaje cotidiano: **Mapa de cuarteles**, **Datos de los cuarteles** y **Personas que muestrean**. Mostrar siempre un archivo de ejemplo y aceptar el archivo propio en el mismo lugar.

## Criterio de éxito del MVP

Una persona que trabaja sola debería poder crear su cuenta, registrar el campo y guardar su primer apunte sin preparar archivos ni pedir ayuda técnica. Quien ya tenga archivos debe poder cargarlos, revisar el resultado antes de guardar y continuar sin perder los datos que ya existen. El piloto debería validar esas dos rutas con agricultores reales antes de añadir más módulos.
