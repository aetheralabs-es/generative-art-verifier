# Generative art verifier for Algorand

*[Español](README.es.md)*

Give it an NFT id. It reads the artwork's code and seed from Algorand, draws the piece again in your browser and compares the result with the image recorded in the NFT.

No wallet, no server and no dependencies. If the website and the image host disappeared, the piece could still be redrawn.

## Try it

Open **[the verifier](https://aetheralabs-es.github.io/generative-art-verifier/)** and type one of these MainNet pieces, or go straight to [Bichos #1](https://aetheralabs-es.github.io/generative-art-verifier/?asset=3824837758&lang=en).

| Collection | NFT |
|---|---|
| Bichos #1 | `3824837758` |
| Herbario #1 | `3824852003` |
| Telares #1 | `3824855902` |
| Pixel City V2 #1 | `3824866431` |

To run your own copy, serve this folder with any static web server, for example `npx serve .`.

## What it checks

| Check | How |
|---|---|
| The NFT comes from the collection's contract | The asset's creator is the address of that application |
| The contract cannot be changed | Its program is one of the known ones in `src/programs.js` |
| The seed was not chosen by anyone | It is recomputed from the block fixed at purchase |
| The NFT is final | It has no manager, freeze or clawback address |
| The image is the right one | Code + seed → GIF → IPFS fingerprint = the one in the NFT |

It does not judge who the artist is, or the price. It currently recognises collections made with the contract of [AetheraMarket](https://market.aetheralabs.es/en). [FORMAT.md](FORMAT.md) describes the format, so other projects can support it or be added. [DECLARATION.md](DECLARATION.md) is a draft for contracts other than ours: how any NFT could say where its image comes from.

## Tests

- `node test/test.mjs`: offline, with a stored MainNet piece. Needs Node 22.8 or later.
- `node test/live.mjs`: redraws the four MainNet pieces above.
- `node test/serve.mjs`: offline page at `http://127.0.0.1:8793/?asset=3824837758`. On the same server, `/test/isolation.html` tries to break out of the sandbox.

## Security

The artist's code is untrusted. The page runs it in a worker inside a sandboxed frame with its own origin and a policy that forbids network access; only validated numbers come out. The tests use `node:vm`, which is not a security barrier: never run them with unknown art.

The pages read Algorand through the free public nodes of [Nodely](https://nodely.io), which see your IP address and the NFT you ask for. Change `NETWORKS` in `src/chain.js`, and `connect-src` in `index.html`, to use your own node.

Found a problem? Write to hola@aetheralabs.es.

## Licence

MIT, except the artwork stored in `test/fixtures/` and the Aethera Labs name and logo, which are not covered by it.
