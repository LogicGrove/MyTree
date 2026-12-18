# MyTree

[**Abrir MyTree en GitHub Pages**](https://logicgrove.github.io/MyTree/)

Sin conexión a Supabase, la web publicada muestra un árbol de demostración. Puedes abrir bolas y probar las luces. Las invitaciones y los mensajes reales necesitan la configuración de abajo.

## Cómo funciona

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

El [index.html de la raíz](index.html) y `assets/` son la web ya compilada. Edita [src/index.html](src/index.html) y el resto de `src/`. Vite genera rutas relativas para que todo cargue dentro de `/MyTree/`.

- **Desde una rama**. En [Settings → Pages](https://github.com/LogicGrove/MyTree/settings/pages) elige **Deploy from a branch → main → / (root)**. Tras editar la web, ejecuta `npm run pages` y sube también `index.html` y `assets/`. El flujo comprueba que coincidan con el resultado de la compilación. El archivo `_config.yml` excluye los fuentes y las pruebas de la publicación.
- **Con GitHub Actions**. Elige **GitHub Actions** como origen en la misma pantalla. [MyTree Pages](https://github.com/LogicGrove/MyTree/actions/workflows/pages.yml) prueba y publica `dist/` al subir cambios a `main`. También puedes pulsar **Run workflow** para volver a publicar tras cambiar la configuración. En este modo basta con subir los fuentes.

### Activar los árboles compartidos

1. Crea un proyecto Supabase y ejecuta una vez [la migración](supabase/migrations/001_mytree.sql) en su editor SQL. Deja `mytree_private` fuera de los esquemas expuestos. El cliente llama a `public.mytree` mediante la API de datos.
2. En [Settings → Secrets and variables → Actions → Variables](https://github.com/LogicGrove/MyTree/settings/variables/actions) añade `VITE_SUPABASE_URL` (URL del proyecto, `https://…supabase.co`) y `VITE_SUPABASE_PUBLISHABLE_KEY` (clave pública `sb_publishable_…`). Ambas se incluyen en la web. Nunca uses una clave secreta ni `service_role`.
3. Si publicas con **GitHub Actions**, vuelve a ejecutar **MyTree Pages**. Si publicas desde **main**, añade también esas dos variables a `.env.local` en la raíz y ejecuta `npm run pages`. Sube los archivos generados, sin incluir `.env.local`.
4. Abre la web, crea un árbol y prueba la invitación en otro dispositivo.

Si configuras `.env.local`, reinicia Vite. El servidor de desarrollo también usará la base remota. Para volver a la base temporal, retira ambas variables y reinicia Vite.
