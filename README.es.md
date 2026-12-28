# Comprobador de arte generativo para Algorand

*[English](README.md)*

Dale el número de un NFT. Lee de Algorand el código y la semilla de la obra, vuelve a dibujar la pieza en tu navegador y la compara con la imagen anotada en el NFT.

Sin billetera, sin servidor y sin dependencias. Aunque desaparecieran la web y el almacén de imágenes, la pieza se podría volver a dibujar.

## Pruébalo

Abre **[el comprobador](https://aetheralabs-es.github.io/generative-art-verifier/?lang=es)** y escribe una de estas piezas de MainNet, o ve directamente a [Bichos #1](https://aetheralabs-es.github.io/generative-art-verifier/?asset=3824837758&lang=es).

| Colección | NFT |
|---|---|
| Bichos #1 | `3824837758` |
| Herbario #1 | `3824852003` |
| Telares #1 | `3824855902` |
| Pixel City V2 #1 | `3824866431` |

Para usar tu propia copia, sirve esta carpeta con cualquier servidor web estático, por ejemplo `npx serve .`.

## Qué comprueba

| Comprobación | Cómo |
|---|---|
| El NFT sale del contrato de la colección | Lo creó la dirección de esa aplicación |
| El contrato no se puede cambiar | Su programa es uno de los conocidos, en `src/programs.js` |
| Nadie eligió la semilla | Se recalcula desde el bloque fijado en la compra |
| El NFT es definitivo | No tiene direcciones de gestión, congelación ni retirada |
| La imagen es la correcta | Código + semilla → GIF → huella IPFS = la del NFT |

No valora quién es el artista ni el precio. Por ahora reconoce colecciones hechas con el contrato de [AetheraMarket](https://market.aetheralabs.es). [FORMAT.md](FORMAT.md) describe el formato (en inglés), para que otros proyectos puedan usarlo o añadirse. [DECLARATION.md](DECLARATION.md) es un borrador para contratos que no son nuestros: cómo podría decir cualquier NFT de dónde sale su imagen.

## Pruebas, seguridad y licencia

Las instrucciones de las pruebas y los detalles de seguridad están en el [README en inglés](README.md). Si encuentras un problema, escribe a hola@aetheralabs.es.

Licencia MIT, salvo la obra guardada en `test/fixtures/` y el nombre y el logotipo de Aethera Labs.
