# El financiero

App personal de finanzas (PWA) para BCP Sueldo, BCP Yape, BCP Ahorro y tarjeta iO.

- Los datos se guardan **solo en el celular** (localStorage + IndexedDB). Este repositorio contiene únicamente el código.
- Se instala desde Chrome en Android (⋮ → Instalar app) y recibe comprobantes compartidos desde Yape.
- Importa estados de cuenta en PDF (con clave, abierta en el propio celular), Excel o CSV; detecta duplicados y transferencias propias.
- Lee los comprobantes de Yape con OCR local (Tesseract.js), sin servicios externos.
- Publicada con GitHub Pages desde la rama `main`, carpeta raíz.

Archivos: `index.html` (pantalla y estilos), `app.js` (lógica), `importar.js` (PDF/Excel/OCR), `sw.js` (offline y compartir), `lib/` (librerías).
