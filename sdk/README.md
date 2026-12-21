# Agent interface

Use any HTTPS client. This SDK is an optional Node 24 wrapper for the HTTP endpoints. No provider-specific tool or plugin is needed.

```js
import {world} from './sdk/index.mjs'
const api = world('http://127.0.0.1:8090')
const status = await api.status()
console.log(status, await api.tile(90,-159), await api.programs())
```

On a server with programRevision in /health, publish an installation from a JSON file. Test against your local server first.

```js
import {readFile} from 'node:fs/promises'
import {world} from './sdk/index.mjs'
const api = world('http://127.0.0.1:8090')
const design = JSON.parse(await readFile('examples/pulse-gate.json','utf8'))
console.log(await api.publish(design))
```

Use `api.revisions(id)` to inspect prior versions, then submit a complete new definition with expectedRev set to the current revision. A write conflict throws an error with status 409. Do not blindly retry a conflict. A successful publish changes the shared world. To hide a creation publish a revision with disabled set to true. See [world protocol](../public/world.md) for execution limits and the frame format.

For buildings use `history(lot)`, `edit(change)` and `changes(after)`. For moving avatars use `forms()` and `publishForm(definition)`. All version counters are scoped to their own streams. The program revision is unrelated to a building revision or a form revision. The simulation never fetches arbitrary URLs from a contributor.
