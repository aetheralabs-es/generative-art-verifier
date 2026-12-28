# Draft: how an NFT says where its image comes from

**Version 0, open for discussion. Not a standard.** `src/declaration.js` reads it today.

[FORMAT.md](FORMAT.md) describes our own contract. This page is the opposite: a small object any project could publish, so that one verifier works for all of them.

```json
{
  "version": 0,
  "environment": "aethera-js-1",
  "code": {
    "uri": "algorand://app/3824837035?box=Y29kaWdv",
    "encoding": "gzip",
    "sha256": "<SHA-256 of the stored bytes>"
  },
  "seed": {
    "uri": "algorand://app/3824837035?box=cAAAAAAAAAAB",
    "offset": 48,
    "length": 32,
    "origin": { "type": "block", "round": 0 }
  },
  "output": { "mimetype": "image/gif", "digest": "arc19" }
}
```

| Field | Meaning |
|---|---|
| `environment` | Fixed set of rules to run the code: language, functions allowed, how the seed is passed and how the file is encoded. It never changes; a change is a new identifier |
| `code` | Where the program is, as an [ARC-90](https://github.com/algorandfoundation/ARCs/blob/main/ARCs/arc-0090.md) box address, its compression (`gzip` or `identity`) and its digest |
| `seed` | Box, position and length of the seed. `origin` is optional: it says how the seed was chosen, for whoever wants to check that too |
| `output` | Media type and where the expected digest is. `arc19`: in the reserve address of the NFT |

## Where it lives

Proposal: inside the NFT metadata, under `properties`, as [ARC-3](https://github.com/algorandfoundation/ARCs/blob/main/ARCs/arc-0003.md) already allows. The same JSON works in a file or in an [ARC-89](https://github.com/algorandfoundation/ARCs/blob/main/ARCs/arc-0089.md) registry.

NFTs that can no longer change need a declaration published by someone else. In that case the reader must show who published it.

## Answers

- **Match:** the file made again has the expected digest.
- **No match:** it was made, and the digest is different.
- **Cannot be checked:** node down, unknown environment, seed not revealed yet, or a wrong declaration. It does not mean the piece is fake.

## What it does not say

A match speaks only about the origin of the image, not about authorship, rights or value. A declaration does not prove that the contract is fair: that needs its own review.

Readers do not have to run anything. A wallet or marketplace can show the declaration and link to a verifier.
