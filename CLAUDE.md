# Proyecto: Fight a Tronki (PWA Arcade Fighter)

- Juego de lucha arcade 2D en HTML5 Canvas diseñado como PWA móvil en orientación horizontal (`960x540` lógica).
- Sin dependencias externas ni bundlers; se ejecuta directamente en cualquier servidor estático.
- Plantilla de 10 personajes de cuerpo completo en `assets/foto1.png` ... `assets/foto10.png` e icono en `assets/icon-512.png`.
- Los personajes, sus estadísticas y su `specialType` único se configuran en el array `CHARACTERS` de `game.js`.
- Al procesar fondos de imágenes en `assets/`, usar `rembg` o flood-fill desde los bordes; NUNCA borrar el blanco globalmente porque hay batas médicas/científicas y ropa de chef blanca.
- Al modificar assets o código para producción, incrementar `CACHE_NAME` en `sw.js`.
