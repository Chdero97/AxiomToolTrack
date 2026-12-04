# ToolTrack Kiosco

Aplicación web para administrar herramental, controlar entradas y salidas, programar mantenimiento preventivo y conservar la trazabilidad completa. Puede publicarse como sitio estático en GitHub Pages y usar Supabase para compartir los datos entre computadoras.

## Conectar GitHub Pages con Supabase

GitHub Pages sirve los archivos estáticos. La base de datos y el inicio de sesión los proporciona Supabase; no se necesita alojar un servidor Node para esta configuración.

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. En **SQL Editor**, abre `supabase-schema.sql` desde este proyecto, copia todo el contenido y ejecútalo. Esto crea la tabla compartida y sus políticas de seguridad.
3. En **Project Settings → API**, copia el **Project URL** y la **anon / publishable key**. Nunca copies la `service_role` key.
4. En **Authentication → URL Configuration**, configura como **Site URL** la dirección de GitHub Pages (por ejemplo `https://TU-USUARIO.github.io/TU-REPOSITORIO/`) y agrega esa misma dirección a **Redirect URLs**. En **Authentication → Sign In / Providers**, deshabilita el registro público si solo administradores deben crear cuentas.
5. Edita `supabase-config.js` y pega los dos valores públicos:

   ```js
   window.TOOLTRACK_SUPABASE_CONFIG = {
     url: "https://TU-PROYECTO.supabase.co",
     anonKey: "TU_CLAVE_PUBLISHABLE"
   };
   ```

   Esta URL y la clave publishable pueden estar en el sitio público: la protección de los datos la aplican Supabase Auth y las políticas RLS de la base. No pongas contraseñas ni claves `service_role` en ese archivo.
6. Despliega la función segura `admin-create-user` desde la carpeta `supabase/functions/admin-create-user`. Con Supabase CLI, desde la raíz del proyecto:

   ```powershell
   npx supabase init
   npx supabase login
   npx supabase link --project-ref TU_PROJECT_REF
   npx supabase functions deploy admin-create-user
   ```

   La función utiliza `SUPABASE_SERVICE_ROLE_KEY` desde los secretos del entorno de Supabase; nunca la añadas a GitHub ni a `supabase-config.js`.
7. En **Authentication → Users**, crea la primera cuenta administrativa. En **SQL Editor**, asígnale el perfil inicial `admin` (cambia el correo):

   ```sql
   UPDATE auth.users
   SET raw_app_meta_data =
     COALESCE(raw_app_meta_data, '{}'::jsonb) ||
     '{"tooltrack_role":"admin"}'::jsonb
   WHERE email = 'admin@empresa.com';
   ```

8. Guarda `supabase-config.js`, súbelo al mismo repositorio/branch que publica GitHub Pages y espera a que termine el despliegue. Abre la URL de GitHub Pages e inicia sesión con la cuenta administradora.
9. En ToolTrack → **Configuración → Usuarios y accesos**, el administrador ya puede crear cuentas directamente con correo, contraseña y perfil. Las cuentas nuevas se crean en Supabase Auth; el perfil queda guardado en `app_metadata`. Perfiles disponibles: `admin`, `engineer`, `technician`, `operator`.
10. Prueba la misma URL en otra computadora e inicia sesión con el nuevo usuario. La primera cuenta con permiso de escritura inicializa la tabla con los datos locales de ese navegador si todavía está vacía. Si Supabase ya contiene información, esa información reemplaza la copia local. Exporta un respaldo antes de iniciar.

Cada guardado se confirma en Supabase. Si dos personas intentan guardar usando una revisión vieja, ToolTrack informa el conflicto y pide recargar en vez de sobrescribir datos.

## Inicio local

Requiere [Node.js LTS](https://nodejs.org/). En una terminal abierta en la carpeta, ejecuta `npm start` y abre `http://localhost:8080`. Sin configurar `supabase-config.js`, los datos se guardan solo en ese navegador.

## Funciones

- Alta y edición de herramentales, tipos y checklists.
- Alertas y bloqueos de mantenimiento.
- Entrega a piso, regreso a Tool Crib y registro de scrap.
- Trazabilidad de altas, movimientos, mantenimiento y cambios.
- Respaldo/restauración JSON y exportación CSV.

## Perfiles

- **Administrador:** acceso completo.
- **Ingeniero:** acceso completo a operación, configuración y respaldos.
- **Técnico:** puede dar de alta herramentales, registrar movimientos y realizar mantenimientos.
- **Operador:** solo consulta y exporta inventario.

En GitHub Pages, los perfiles se verifican con el claim `app_metadata.tooltrack_role` y RLS aplica los permisos directamente en Supabase. Los administradores pueden dar de alta usuarios desde **Configuración → Usuarios y accesos**; la función de Supabase comprueba el rol y usa su clave administrativa solo del lado de Supabase.

## Notas

- En GitHub Pages, todas las computadoras deben abrir la misma URL publicada.
- Los proyectos gratuitos de Supabase tienen límites y pueden pausarse por inactividad; revisa el plan vigente.
- Exporta respaldos periódicamente.
- `supabase-config.js` contiene únicamente la URL del proyecto y la clave publishable, nunca credenciales administrativas.
