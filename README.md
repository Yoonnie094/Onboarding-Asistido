# GAMAC

**Gestión simple para tu campo.** GAMAC ayuda a pequeños agricultores a organizar la información de sus campos, sus cuarteles y las labores de cada temporada desde un solo lugar.

El proyecto está pensado para empezar con los datos reales que ya tiene cada agricultor. No exige tener un mapa o una planilla para crear una cuenta o comenzar a usar el cuaderno.

## Qué puedes hacer

- Crear una cuenta con correo verificado, nombre de usuario y contraseña.
- Crear y administrar campos con su región y comuna.
- Completar el perfil de la persona encargada del campo.
- Cargar cuarteles desde un mapa KML o GeoJSON, una planilla Excel o CSV, o ambos. GAMAC revisa las columnas y cruza los datos con los polígonos por el código del cuartel.
- Registrar labores, riegos, observaciones, aplicaciones y cosechas en el cuaderno. Los apuntes pueden incluir fecha, cuartel, cantidad y unidad.
- Consultar un resumen del campo basado en los registros y datos que la persona ingresa.
- Descargar los apuntes del cuaderno en CSV.
- Seguir anotando temporalmente sin conexión: los apuntes nuevos quedan en el navegador y se sincronizan al volver a tener internet.

Los campos que faltan se pueden completar más adelante. GAMAC no diagnostica la salud de los cultivos ni prescribe tratamientos; sus resúmenes dependen de la información disponible.

También puedes probar con un campo de ejemplo privado y editable, e importar listas propias de muestreadores desde Excel o CSV.

## Tecnologías

- Next.js 16, React 19 y TypeScript.
- Supabase Auth y PostgreSQL con políticas de seguridad por usuario y campo (RLS).
- Leaflet para visualizar los polígonos de los cuarteles.
- Supabase CLI 3, instalado como dependencia de desarrollo del proyecto.

## Requisitos

- Node.js 20.9 o posterior y npm.
- Un proyecto Supabase para autenticación y datos reales.
- Docker Desktop solo si quieres levantar toda la plataforma Supabase localmente con `supabase start`.

## Ejecutar GAMAC

1. Instala las dependencias:

   ```bash
   npm ci
   ```

2. Crea `.env.local` en la raíz y agrega las credenciales públicas del proyecto Supabase:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
   ```

   Puedes partir desde `.env.example`. Nunca pongas una clave `service_role` o una clave secreta en una variable `NEXT_PUBLIC_*`.

3. Inicia el servidor local:

   ```bash
   npm run dev
   ```

4. Abre [http://localhost:3000](http://localhost:3000).

## Configurar Supabase

### Proyecto nuevo

1. Crea un proyecto en Supabase y copia el **Project URL** y la **Publishable key** a `.env.local`.
2. En **Authentication → Providers → Email**, habilita el registro y la confirmación de correo.
3. Si quieres que la confirmación sea con código, edita **Authentication → Email Templates → Confirm signup** para mostrar `{{ .Token }}`.
4. En **Authentication → URL Configuration**, agrega las URL de tu aplicación, por ejemplo `http://localhost:3000/auth/callback` para desarrollo local y el dominio de producción para Vercel.
5. Abre `supabase/gamac_nuevo_proyecto.sql` en el SQL Editor de Supabase y ejecútalo una sola vez. Este archivo consolida las tablas, funciones, políticas RLS y la carga de cuarteles. No ejecutes además las migraciones individualmente sobre esa base recién creada.

### Base de datos existente

No ejecutes el archivo consolidado ni reinicies una base que contenga datos. Revisa primero cuáles cambios ya están aplicados y ejecuta únicamente las migraciones pendientes, en orden:

1. `supabase/migrations/20261106000100_foundation.sql`
2. `supabase/migrations/20261109000100_onboarding_asistido.sql`
3. `supabase/migrations/20261203000100_gamac_small_farm_mvp.sql`
4. `supabase/migrations/20261203000200_importar_cuarteles_desde_cuaderno.sql`
5. `supabase/migrations/20261203000300_demo_gamac.sql`
6. `supabase/migrations/20261203000400_invitar_personas_al_campo.sql`

Las migraciones SQL se pueden ejecutar desde el SQL Editor. El CLI del proyecto se puede consultar desde PowerShell con:

```bash
npx.cmd supabase --help
npx.cmd supabase --version
```

En otras terminales, usa `npx supabase`.

Para levantar una instancia Supabase local también necesitas inicializar la configuración local y tener Docker Desktop funcionando. La aplicación puede conectarse directamente a un proyecto Supabase alojado sin ejecutar el stack local.

## Comandos del proyecto

```bash
npm run dev        # desarrollo local
npm run lint       # revisión de estilo y errores comunes
npm run typecheck  # comprobación de TypeScript
npm run build      # compilación de producción
npm run start      # servidor de producción compilado
```

Si PowerShell bloquea los scripts `npm` o `npx`, ejecuta sus equivalentes `npm.cmd` y `npx.cmd`.

## Despliegue en Vercel

Conecta el repositorio GitHub a Vercel y configura estas variables en los entornos que usarás (**Production**, **Preview** y/o **Development**):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Después de agregar o cambiar variables, vuelve a desplegar para que el nuevo despliegue las reciba. Agrega el dominio de Vercel a las URL permitidas de Supabase Auth y a sus Redirect URLs. No publiques `.env.local` ni claves secretas en GitHub.
