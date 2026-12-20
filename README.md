# MyTree

[**Abrir MyTree en GitHub Pages**](https://logicgrove.github.io/MyTree/)

Cada árbol empieza vacío. Elige uno de cuatro colores, una estrella, una luna o un corazón y uno de tres tipos de luces. La vista previa muestra el diseño que recibirán tus invitados. Cada bola corresponde a una nota escrita por una persona.

## Prueba inmediata

Pulsa **Crear árbol de prueba** o **Probar sin cuenta**, escribe tu nombre y usa **Añadir nota**. Elige el color de la bola y pulsa **Colgar en el árbol**. La prueba no tiene espera de Navidad. Toca una bola, agita el móvil para soltar el papel y gíralo en horizontal para leer la nota. Con **Editar diseño** y el botón para continuar la prueba puedes cambiar el aspecto sin perder las notas.

La prueba se guarda en el navegador de este dispositivo. Otras personas que usen el mismo perfil podrán verla. Puedes eliminar notas o borrar la prueba completa. Borrar los datos del sitio también elimina la prueba.

El editor y la prueba funcionan en GitHub Pages sin servidor. Al abrir el editor, la web comprueba la disponibilidad de la API configurada en [deployment.json](deployment.json). Solo muestra el registro y las invitaciones si la API confirma que puede usar las tablas privadas. Si el servicio se recupera, recarga la página para volver a verlos. Las pruebas nunca se envían a la base de datos.

## Árbol compartido

Pulsa **Crear mi árbol** y elige tu nombre público. Para entrar en otro dispositivo con **Ya tengo cuenta**, añade un usuario de 3 a 24 letras sin tildes, números o guiones bajos y una contraseña única de 12 a 128 caracteres. Cada usuario tiene un árbol. Si omites ambos campos, conserva el enlace privado. Al cerrar o recargar la página de una cuenta tendrás que volver a entrar.

En **Mis enlaces**, comparte **solo la invitación** (`#a/CÓDIGO`) o el código de 12 caracteres. Puedes usar el menú de compartir del móvil. En **Tengo un código** puedes pegar un código o un enlace de esta web. Tus invitados ven el nombre, las bolas y la fecha local de apertura. Pueden colgar mensajes. Pulsa **Actualizar** en tu árbol para verlos. Desliza rápido para que el árbol 3D siga girando por inercia. Tócalo de nuevo para frenarlo.

El **enlace privado** (`#mi/CÓDIGO/CLAVE`) permite gestionar todo el árbol, incluso sin contraseña. Guárdalo de forma segura y evita abrirlo en dispositivos compartidos, ya que el historial puede conservarlo. **Salir** cierra la vista actual y no revoca copias del enlace. Si pierdes el enlace y no tienes acceso a la cuenta, no hay recuperación. **Eliminar árbol** elimina también la cuenta asociada y las notas.

El servidor permite leer desde las 00:00 del 25 de diciembre en la zona horaria del creador al crear el árbol. Si lo creas el 25, se abre ese día. Desde el 26, los árboles nuevos esperan a la Navidad siguiente. Los ya abiertos siguen disponibles.

## Explorar el árbol en 3D

Arrastra con un dedo o el ratón para rodear el abeto. El movimiento vertical permite verlo desde el frente hasta la copa, sin pasar por debajo del pie. Separa dos dedos para acercarte y muévelos juntos para cambiar la altura del encuadre. También puedes usar la rueda del ratón, las flechas del teclado y los botones **+** y **−**. Al acercarte se abre automáticamente la vista inmersiva, que ocupa todo el espacio visible del navegador. Aleja hasta el mínimo o pulsa **×** para volver al editor.

El botón de la bola enfoca el siguiente mensaje, incluso si está detrás del árbol. El de las esquinas amplía la vista. Pulsa **360°** o la tecla **Inicio** para restablecer la cámara. Hay doce puntos de enganche por página. Cuando abras una bola, desliza el dedo por ella para inspeccionar el relieve antes de agitar.

Three.js construye las ramas, las agujas y los adornos en el dispositivo. La escena se dibuja cuando cambia la vista, el diseño o la luz. Si WebGL 2 no está disponible, se conserva la vista ilustrada con acceso a las mismas notas.

## Movimiento, vibración y luz

La prueba y las notas compartidas ya desbloqueadas se abren en dos pasos.

1. Toca una bola. Si el navegador pide permiso de movimiento, acéptalo y agita el móvil suavemente. La bola se balancea y el indicador avanza. Si hay vibración, los pulsos se alargan con el progreso y se aceleran con las sacudidas. También puedes pulsar **Abrir sin agitar**.
2. Cuando salga el papel, gira el móvil en horizontal. Si el giro automático está bloqueado, mantén el teléfono de lado un momento. Si no responde, pulsa **Desplegar papel**.

La bombilla permite cambiar las luces a mano. Si el navegador proporciona luz ambiental, el fondo se oscurece y las luces se encienden por debajo de 25 lux. Vuelven al estado de día al superar 45 lux. Si el navegador no entrega lecturas válidas, la escena usa el horario local de noche de 19:00 a 08:00. En **Cómo funciona** puedes consultar los lux o el horario activo y volver al modo automático después de pulsar la bombilla. Este horario solo afecta a la iluminación. Las lecturas se procesan en el dispositivo y no se guardan.

## Interfaz

El paisaje tiene estrellas que titilan, nieve a dos velocidades y desplazamiento suave al girar el árbol. La animación emplea capas CSS y no requiere dibujar continuamente el árbol en WebGL. Se desactiva con la preferencia del sistema de movimiento reducido.

El panel utiliza un mapa de desplazamiento SVG calculado al cambiar de tamaño y desenfoque del fondo. La textura mide como máximo 192 píxeles por lado y se reutiliza al salir del zoom. El diseño mantiene un fondo legible sin filtros y respeta las preferencias de movimiento y transparencia reducidos.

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

La web estática se sirve desde GitHub Pages. El [servidor](server/start.mjs) de Prisma Compute recibe las peticiones y llama a una función parametrizada en Prisma Postgres. La base comprueba la clave privada y la fecha de apertura en cada lectura. Los invitados solo reciben el nombre del árbol, su fecha, la zona horaria, el diseño y los identificadores y colores de las bolas.

### Privacidad y límites

Las notas compartidas se cifran en el navegador con JWE (ECDH-ES sobre P-256 y AES-256-GCM). Las bolas nuevas incluyen una copia del nombre cifrada por separado. Solo quien tiene el acceso privado puede verla antes de Navidad al pasar el ratón, enfocar la bola con el teclado o tocarla. En las bolas anteriores el nombre se desbloquea con la nota. La firma es un nombre elegido por el invitado y no verifica su identidad. La clave privada de descifrado se genera en el dispositivo. Si creas una cuenta, se guarda una copia cifrada de tus claves. El navegador usa PBKDF2-SHA512 con 220 000 iteraciones y una sal específica del usuario para obtener una prueba de acceso y una clave de cifrado separada. El servidor recibe la prueba y guarda su hash. La contraseña y la clave de descifrado en claro quedan en el navegador.

La invitación es pública para quien reciba el código. Los metadatos de cada árbol, el usuario de la cuenta, las fechas, el tamaño de las notas y el color de las bolas quedan visibles para el operador de la base de datos. El servicio depende de la integridad del código servido por Pages, de la API que distribuye la clave pública y del dispositivo. El cifrado no evita el borrado por alguien con permisos sobre la base de datos. La prueba local conserva sus notas sin cifrar en el navegador.

La API exige el origen configurado en el navegador y valida por separado el formato y los permisos de cada operación. Limita la frecuencia por proceso, incluida la entrada por usuario. PostgreSQL limita cada árbol a 20 envíos en un minuto y 240 bolas en total. El servidor conecta mediante TLS 1.2 o superior y verifica el certificado de PostgreSQL. Mantén la terminación HTTPS del servicio en producción. No registres cuerpos de solicitudes ni parámetros SQL.

### Configuración inicial

1. Crea un proyecto en Prisma con una base PostgreSQL vacía. Aplica una sola vez [la migración](database/001_mytree.sql) con la conexión directa. Usa el mismo rol de la base que ejecutará la aplicación. La función `mytree_private.mytree(text,jsonb)` se ejecuta con los permisos del invocador y las tablas tienen seguridad por filas. No concedas acceso al esquema a usuarios web. Esta migración es para instalaciones nuevas.
2. En Prisma Compute, guarda la cadena de conexión PostgreSQL con TLS como `DATABASE_URL` en **Production**. Para el tráfico de la aplicación usa la conexión agrupada. No guardes credenciales en Git, en GitHub Pages ni en variables `VITE_*`. Las vistas previas deben usar bases independientes.
3. Enlaza el proyecto a `LogicGrove/MyTree` con Prisma Builds. En cada actualización de `main`, el servicio usa `npm run build` y `npm start`. Prisma proporciona `PORT`. El origen web permitido es `https://logicgrove.github.io`. Para otro dominio configura `SITE_ORIGIN` con el origen exacto sin ruta.
4. Una vez verificada la API, pon su origen HTTPS público en `apiOrigin` dentro de [deployment.json](deployment.json), sin barra al final. Ejecuta `npm run pages` y sube la configuración junto con el HTML y los recursos actualizados. La web llama a `GET /ready` y a `POST /rest/v1/rpc/mytree`. La primera ruta responde al origen permitido con `{"ready":true}` cuando el servidor tiene disponible la base de datos. El resultado se reutiliza 30 segundos. Tras cambiar variables de entorno, comprueba el despliegue activo.
5. Crea un árbol de prueba. Abre la invitación en una sesión independiente, cuelga una nota y actualiza la vista privada. Antes de Navidad debe aparecer la bola y quedar bloqueada la lectura.

### Desarrollo

Para probar el servidor con una base separada, define `DATABASE_URL` en el entorno del servidor, configura `SITE_ORIGIN` con el origen local de Vite y ejecuta `npm start`. En el cliente puedes usar `VITE_API_URL=http://127.0.0.1:3000` en `.env.local`. Quita esa variable antes de generar la versión pública.
