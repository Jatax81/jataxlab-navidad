# Catálogo navideño de JataxLab

Incluye 84 colecciones de diseños, filtros por producto, búsqueda por nombre o código, ampliación de láminas y un formulario que prepara la consulta en WhatsApp. Funciona como sitio estático.

## Publicar en GitHub Pages

1. Descomprime el ZIP.
2. Crea un repositorio público en GitHub. Puedes llamarlo `jataxlab-navidad`.
3. Sube los archivos y carpetas descomprimidos a la raíz de la rama `main`. Comprueba que GitHub muestre `index.html` directamente en la raíz.
4. En **Settings → Pages**, selecciona **Deploy from a branch** bajo **Source**. Elige `main` y `/(root)`, y guarda.
5. Cuando **Pages** muestre que el sitio está publicado, copia allí el enlace para compartirlo con tus clientes.

[Documentación de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Actualizar el catálogo

- `catalogo.js` guarda el nombre, código y serie de cada colección. La serie `C` corresponde a camisetas y la serie `T` a tazas y jarros.
- `assets/disenos/` contiene una miniatura y la lámina completa para cada código.
- `app.js` contiene el número de WhatsApp, los productos y los precios unitarios. Si cambias el número, actualiza también el enlace de respaldo del pie en `index.html`. Si cambias los precios unitarios, actualiza también los precios «Desde» de `index.html`.
- Las láminas de referencia conservan las marcas de Print Life EC. El logo de JataxLab está en `assets/jataxlab.png`.
