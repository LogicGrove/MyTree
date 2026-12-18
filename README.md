# MyTree

Crea un árbol de Navidad sin cuenta. Comparte **solo la invitación** (`#a/CÓDIGO`) o el código de 12 caracteres. Tus invitados eligen una bola y dejan un mensaje firmado. Nunca ven las notas de los demás.

Guarda tu **enlace privado** (`#mi/CÓDIGO/CLAVE`): es la única forma de recuperar el acceso. Quien lo tenga puede eliminar el árbol y, desde Navidad, leer y borrar mensajes. Si ya tenías la página abierta, pulsa **Actualizar** para ver las nuevas bolas o comprobar el desbloqueo.

El servidor permite leer desde las 00:00 del 25 de diciembre en la zona horaria del creador al crear el árbol. Si lo creas el 25, se abre ese día; desde el 26, los árboles nuevos esperan a la Navidad siguiente. Los ya abiertos siguen disponibles.

Toca una bola, agita el móvil y gíralo en horizontal para desplegar el papel. También puedes pulsar **Abrir sin agitar** y **Desplegar papel**. La bombilla permite controlar las luces manualmente. El movimiento, la vibración y la luz ambiental dependen del dispositivo, del navegador y de sus permisos.

## Probar en local

Con Node.js 24:

```sh
npm ci
npm run dev
```

Sin variables de Supabase, el servidor de desarrollo usa PostgreSQL en memoria (PGlite). Prueba la invitación en otra ventana del mismo equipo. **Reiniciar el servidor borra los árboles locales.**

```sh
npm test
npx playwright install chromium
npm run e2e
npm run build
```

Las pruebas usan bases temporales, incluida una con mensajes desbloqueados. `npm run build` comprueba TypeScript y genera la web estática en `dist/`.

## Publicar en GitHub Pages

1. Crea un proyecto Supabase y ejecuta una vez [la migración](supabase/migrations/001_mytree.sql) en su editor SQL. Deja `mytree_private` fuera de los esquemas expuestos. El cliente llama a `public.mytree` mediante la API de datos.
2. En GitHub → **Settings → Secrets and variables → Actions → Variables**, añade `VITE_SUPABASE_URL` (URL del proyecto, `https://…supabase.co`) y `VITE_SUPABASE_PUBLISHABLE_KEY` (clave pública `sb_publishable_…`). Ambas se incluyen en la web. Nunca uses una clave secreta ni `service_role`.
3. En **Settings → Pages**, selecciona **GitHub Actions**. El flujo [MyTree Pages](.github/workflows/pages.yml) prueba y publica al subir cambios a `main` o al ejecutarlo manualmente.
4. Abre la URL HTTPS publicada desde el móvil. Crea un árbol y abre la invitación en otro dispositivo para comprobar que comparten los datos.

Para usar Supabase durante el desarrollo, pon las mismas variables en `.env.local` y reinicia Vite. Con esa configuración, las acciones afectan a la base remota.
