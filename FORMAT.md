# On-chain format

What the verifier reads. Any project can write a compatible reader from this page. Names inside the contract are in Spanish.

## Artwork code

One JavaScript file without imports, defining three globals:

| Name | Meaning |
|---|---|
| `N` | Side of the square image, in pixels |
| `FRAMES` | Frames in the loop |
| `crear(seed)` | Receives 64 hexadecimal characters. Returns `{ rasgos, paleta, indices(n) }` |

- `rasgos`: traits, an object of strings.
- `paleta`: 2 to 63 colours, `[r, g, b]` with integers from 0 to 255.
- `indices(n)`: frame `n`, one palette index per pixel, row by row (`N × N` values).

The result may depend only on the seed. The environment has plain JavaScript only: no network, clock or `Math.random` (`src/clean.js`).

## Application boxes

Integers are big-endian `uint64`.

| Box name | Contents |
|---|---|
| `codigo` | The artwork code, gzip |
| `p` + number | One piece, 81 bytes |

| Piece bytes | Field |
|---|---|
| 0–7 | NFT (asset id) |
| 8–39 | Buyer's public key when it was sold |
| 40–47 | Round whose block gives the seed (0 in contracts from before 25 Dec 2026) |
| 48–79 | Seed; all zeros until it is revealed |
| 80 | Bit 7: image recorded. Bit 6: seed revealed |

## Seed

```
seed = SHA-256( block seed of the round ‖ uint64(application id) ‖ uint64(piece number) )
```

The purchase fixes a round that does not exist yet, so nobody knows the seed when signing.

## Image

`src/gif.js` turns the frames into an animated GIF at 12 frames per second. The encoder is part of the format: changing one byte of its output breaks every existing piece.

The file is identified by the CIDv0 given by `ipfs add --cid-version=0` (256 KiB chunks). The NFT follows [ARC-19](https://github.com/algorandfoundation/ARCs/blob/main/ARCs/arc-0019.md): its URL is `template-ipfs://{ipfscid:0:dag-pb:reserve:sha2-256}` and its reserve address holds the SHA-256 digest of that CID.

## Adding another contract

`src/programs.js` lists the SHA-256 of each known approval program. A program belongs there only if it cannot be updated and it freezes the code before the first sale. Open an issue with its source and a verified piece.
