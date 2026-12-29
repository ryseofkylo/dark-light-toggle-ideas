# UI Lab

Repositorio de experimentos de interfaz, uno por carpeta. Se publica en https://ryseofkylo.github.io/ui-lab/

## Cuando se pide un diseño o experimento nuevo

1. Crear una carpeta nueva en la raíz, en minúsculas y con guiones. No tocar las de otros experimentos.
2. Por defecto, tres archivos planos: `index.html`, `style.css` y `script.js`. Sin dependencias ni compilación.
   Usar Vite y TypeScript solo si el experimento lo necesita (por ejemplo, 3D), y decir por qué.
3. Usar rutas relativas (`style.css`, no `/style.css`): la página vive en una subcarpeta.
4. Guardar una captura real de la página, en su mejor momento, como `captura.jpg` de 1200×675.
5. Sumar la tarjeta en `index.html` de la raíz y la entrada en `README.md`, con el mismo formato que las que ya están.
6. Abrirlo en un navegador antes de darlo por terminado: tamaño de escritorio y de celular, y consola sin errores.

Los requisitos de las carpetas con `package.json` están en `README.md`.

## Cuando se cambia un experimento existente

- Trabajar solo dentro de su carpeta. Leer antes su `README.md` y su `docs/PROGRESS.md`, si existen.
- Si tiene `package.json`, los comandos se corren dentro de la carpeta. En Eclipse, `npm run verify` tiene que pasar.
- Si cambia el aspecto, renovar `captura.jpg`.

## Publicación

- La rama principal es `claude/funny-meitner-ug4sp5`. Todo lo que llega ahí se publica solo.
- La publicación compila, pero no corre pruebas: hay que correrlas antes.

## Textos

Páginas, documentación y commits en español. Comandos para PowerShell.
