# OW Hero Picker

Asistente de selección en español para Overwatch. Funciona en el navegador con React, TypeScript, Vite, Tailwind CSS, un botón de shadcn/ui adaptado al tema, primitivas de Radix y Lucide. Utiliza archivos locales para los datos, imágenes y fuentes. No requiere cuenta, claves ni servidor de aplicación.

## Arranque

Usa Node.js 22.12 o posterior y npm. Desde el directorio del proyecto ejecuta

```sh
npm ci
npm run dev
```

Abre la dirección local que imprima Vite. Para comprobar la compilación y servirla localmente ejecuta

```sh
npm test
npm run build
npm run preview
```

La prueba de navegador se ejecuta con `npm run test:browser`. Compila la aplicación, inicia una vista previa temporal y usa Chrome instalado mediante Playwright. Si utilizas Edge, define `BROWSER_CHANNEL=msedge` en el entorno. El sitio desplegado no requiere Playwright, Python ni Chrome.

## Durante la partida

1. Selecciona rol, formato y mapa. La vista inicial usa Tank, 5v5 y King’s Row en ataque como ejemplo editable. Para empezar sin mapa, abre la imagen y elige **Mapa desconocido**.
2. Completa solo las posiciones que conozcas. El selector omite tu puesto. Pulsa una posición ocupada para sustituir al héroe o dejarla vacía. Un baneo elimina al héroe de ambos equipos y del ranking. «No disponibles» solo restringe tus elecciones.
3. Pulsa una fila para consultar su desglose y cambiar la guía. Abre **Ver análisis** en la primera tarjeta y **Plan de combate** en la guía para ampliar detalles. Puedes comparar dos favoritos y copiar la clasificación o los consejos.
4. **Reiniciar equipos** limpia aliados y enemigos. Conserva tu héroe, su carga y los bloqueos. El icono de reinicio de Partida también limpia tu selección, la carga y los bloqueos. Ambos conservan mapa, formato y preferencias.
5. En **Mis favoritos** tienes hasta cinco plazas por rol. El primer héroe añadido es el principal hasta que marques otro con la estrella. Arrastra las filas o usa sus flechas. El dominio inicial de 50 es un valor editable y neutro. La prioridad por dominio viene desactivada.
6. **Counters y sinergias** permite consultar a cualquier héroe pulsando su nombre o retrato superior. **Configuración** permite editar los pesos, activar el dominio y exportar o importar las preferencias.

El navegador guarda en `ow-picker-v1` el rol, formato, listas, orden, principales, dominio, pesos y modo compacto. Las composiciones y el mapa duran solo mientras la página permanece abierta. Una importación válida reemplaza estas preferencias locales. Un archivo incompatible se rechaza.

## Decisiones durante el combate

- En **Estoy jugando con**, elige cualquier héroe disponible de tu rol, incluso uno fuera de tus favoritos. Ajusta manualmente la **Definitiva** de 0 a 100 %. Al cambiar de héroe la carga vuelve a cero para que indiques el valor nuevo. La aplicación no lee la partida ni calcula la transferencia real de carga.
- La recomendación muestra qué hacer ahora y las diferencias respecto a tu héroe. Puedes mantener una definitiva avanzada aunque otro favorito tenga el mejor encaje táctico. La prioridad del dominio se controla desde Configuración.
- Abre **Matriz** en Recomendaciones. Cada fila es una opción y cada columna un enemigo identificado. Pulsa un número para conocer el motivo y ver qué cambia al retirar a ese enemigo del cálculo. El último valor de cada fila incluye el efecto del grupo.
- El icono de monitor del encabezado abre **Segunda pantalla**. Mueve la ventana al segundo monitor y usa el botón de pantalla completa. La ventana recibe en directo los cambios de la pestaña principal, que debe permanecer abierta. Puedes pulsar las celdas allí sin cambiar la selección de la ventana principal. Si el navegador bloquea la apertura, permite ventanas emergentes para el sitio.

## Lectura de capturas

En **Partida**, **Leer captura** acepta una imagen de la tabla de puntuación (Tab) o de la selección de héroe, también a pantalla completa. También puedes pegarla con Ctrl+V o arrastrarla a la página. La aplicación detecta tu héroe y el equipo aliado, y el equipo enemigo si aparece, y rellena la partida. Si hace falta, cambia tu rol y el formato. Los enemigos solo se reemplazan cuando la captura los muestra.

**Capturar pantalla** pide la ventana del juego y lee un cuadro. **Vigilar la pantalla** la revisa cada 4 segundos y rellena la partida cuando aparece la tabla o la selección de héroe. No vuelve a escribir si la pantalla no cambia, así que tus correcciones se respetan. Necesita Chrome o Edge y el juego en ventana o en pantalla completa sin bordes.

También lee el mapa y el lado. La selección de héroe muestra ATAQUE o DEFENSA y el nombre del mapa. En la tabla, el mapa está arriba a la derecha y el lado no aparece, así que se conserva el que ya tenías. Si el nombre no se reconoce, se conserva el mapa actual.

Mientras lee, la aplicación indica que detectó la tabla o la selección de héroe y muestra una barra de avance por equipo.

El **modo compacto** reparte la partida en dos columnas para que todo quepa en la pantalla sin desplazarse, incluido el equipo enemigo. La guía táctica se puede plegar con el botón de su cabecera y en modo compacto queda como una tira.

Todo ocurre en el navegador y la imagen no sale del equipo. La primera lectura descarga unos 35 MB (motor, modelo y lector de texto) y tarda unos segundos.

- Una fila sin héroe conocido (silueta con «?»), un retrato apagado con contador de reaparición o un espacio pendiente en la selección se dejan vacíos. Corrígelos a mano.
- `src/engine/vision.ts` localiza los retratos y la etiqueta de lado, `src/engine/recognize.ts` compara cada retrato con `public/heroes` usando el modelo MobileNetV2 de `public/models/embed.onnx` (Apache 2.0, sin la capa de clasificación) y el color, y `src/engine/applyScan.ts` pasa el resultado a la partida.
- El nombre del mapa se lee con Tesseract (`public/ocr`, Apache 2.0) y se compara con `src/data/maps.json` y `src/data/mapAliases.ts`. Añade ahí los nombres en español de los mapas nuevos.
- Al añadir héroes o cambiar sus retratos, ejecuta `npm run build:refs` para regenerar `public/models/refs.json` y `refs.bin`.
## Estructura

- `src/engine` contiene las funciones puras de evaluación, comparación y consejos.
- `src/data` contiene el catálogo, las fichas, estadísticas, perfiles de terreno, fuentes y reglas de interacción.
- `src/store` maneja preferencias, posiciones y coherencia de la composición.
- `src/components` y `src/pages` implementan la interfaz. Los estilos de escritorio están en `src/style.css` y los secundarios, compactos y adaptativos en `src/layout.css`.
- `src/tests` reúne las pruebas de Vitest y `scripts/browser.mjs` comprueba los flujos con Playwright.
- `public` reúne los recursos gráficos. Las URL originales figuran en los catálogos.

Consulta [el algoritmo](docs/algoritmo.md) y [las fuentes y la actualización por parche](docs/fuentes.md).

## Despliegue

Importa el repositorio en Vercel con la raíz en este directorio. `vercel.json` indica Vite, el comando `npm run build` y la salida `dist`. No hay variables de entorno obligatorias. La navegación es local y no requiere reescrituras. Antes de una publicación externa revisa los permisos de distribución del material gráfico indicado en las fuentes.
