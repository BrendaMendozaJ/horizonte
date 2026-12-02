# Mascota de Horizonte: Lucero

`lucero.webp` es la única imagen: sirve para las tres poses (saludo, pensando, celebrando) y para el avatar del chat.
Su fondo es `#0f3043` (variable `--img`): ponla siempre sobre una zona de ese color o se verá un círculo.

Si falta el archivo o no carga, la app muestra un marcador sencillo (círculo dorado con dos ojos) y no se rompe.
Es decorativa: `alt=""` y `aria-hidden`. Sin imágenes externas ni CDN. El movimiento es solo CSS (ver `docs/maqueta-lucero.html`).
