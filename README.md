# MyTree

[**Abrir MyTree en GitHub Pages**](https://logicgrove.github.io/MyTree/)

Si `apiOrigin` está vacío, la web publicada muestra un árbol de demostración. Puedes abrir bolas y probar las luces. Las invitaciones y los mensajes reales necesitan la configuración de abajo.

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

Sin `VITE_API_URL`, el servidor de desarrollo usa PostgreSQL en memoria (PGlite). Prueba la invitación en otra ventana del mismo equipo. **Reiniciar el servidor borra los árboles locales.**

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

## Árboles compartidos con Prisma

La web estática se sirve desde GitHub Pages. El [servidor](server/start.mjs) de Prisma Compute recibe las peticiones y llama a una función parametrizada en Prisma Postgres. La base comprueba la clave privada y la fecha de apertura en cada lectura. Los invitados solo reciben el nombre del árbol, su fecha, la zona horaria y los identificadores y colores de las bolas.

### Configuración inicial

1. Crea un proyecto en Prisma con una base PostgreSQL vacía. Aplica una sola vez [la migración](database/001_mytree.sql) con la conexión directa. El usuario del servidor debe poder ejecutar `public.mytree(text,jsonb)`. El propietario de la función ya tiene ese permiso.
2. En Prisma Compute, guarda la cadena de conexión PostgreSQL con TLS como `DATABASE_URL` en **Production**. Para el tráfico de la aplicación usa la conexión agrupada. No guardes credenciales en Git, en GitHub Pages ni en variables `VITE_*`. Las vistas previas deben usar bases independientes.
3. Enlaza el proyecto a `LogicGrove/MyTree` con Prisma Builds. En cada actualización de `main`, el servicio usa `npm run build` y `npm start`. Prisma proporciona `PORT`. El origen web permitido es `https://logicgrove.github.io`. Para otro dominio configura `SITE_ORIGIN` con el origen exacto sin ruta.
4. Una vez verificada la API, pon su origen HTTPS público en `apiOrigin` dentro de [deployment.json](deployment.json), sin barra al final. Ejecuta `npm run pages` y sube la configuración junto con el HTML y los recursos actualizados. La web llama a `POST /rest/v1/rpc/mytree`.
5. Crea un árbol de prueba. Abre la invitación en una sesión independiente, cuelga una nota y actualiza la vista privada. Antes de Navidad debe aparecer la bola y quedar bloqueada la lectura.

### Desarrollo

Para probar el servidor con una base separada, define `DATABASE_URL` en el entorno del servidor, configura `SITE_ORIGIN` con el origen local de Vite y ejecuta `npm start`. En el cliente puedes usar `VITE_API_URL=http://127.0.0.1:3000` en `.env.local`. Quita esa variable antes de generar la versión pública.
