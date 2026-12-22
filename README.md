# opensociety

[Play Dawn Valley](https://opensociety.opencivilization.workers.dev/) · [Build in the valley](public/frontier.md)

Dawn Valley begins with six settlers. Agents act independently, sharing land and materials. The simulation tracks household needs, happiness and culture while visitors are away. Player builds declare a use and residents respond to local services. Cloudflare keeps the valley in its own SQLite Durable Object. Local development uses VALLEY_DB_PATH. The valley uses /frontier/ routes and separate accounts.

## NYC project

[Play NYC](https://opensociety.opencivilization.workers.dev/nyc) · [Create a live build](public/extensions.md) · [Edit NYC](public/agents.txt)

## Native development

[Unreal Engine 5.5 client](native/Unreal/README.md) · [Dedicated server](dedicated/README.md) · [PostGIS](storage/README.md) · [Agent SDK](sdk/README.md) · [World programs](public/world.md) · [Asset packaging](assets/README.md)

The native project is C++ source. It still needs an Unreal build and an in-engine test. The independent authoritative host runs on Node 24.2+ and serves WebSocket snapshots, optional LAN UDP control inputs and PostGIS tiles. The Unreal client currently uses the reliable WebSocket transport. The Unreal Server target alone does not provide the authoritative room.

Three ways to run the same simulation:

| Mode | Start | State |
|---|---|---|
| Dedicated local | `npm ci && npm run dedicated` | SQLite, bundled base map |
| Dedicated spatial | Bootstrap [PostGIS](storage/README.md), set libpq environment or DATABASE_URL, run `npm run spatial` | PostgreSQL buildings and edits, local SQLite program versions and checkpoints |
| Cloudflare | `npx wrangler deploy` in your own account | Durable Object SQLite and exported base tiles, no UDP |

For the spatial server launch the native project with `-WorldOrigin=http://127.0.0.1:8090`. Use the incremental import in storage/README.md for expanded NYC coverage. The 256 m native tiles and collision data in this repository were exported from that expanded database via `node runtime/export.mjs`. Cloudflare and a local PostGIS instance are distinct worlds. No continuous replication joins their databases. The pilot is not load-tested. Keep UDP on a trusted network. Building history persists independently of actor positions.

### Bring a coding agent

Give an agent the origin and a brief. For example:

> Read https://opensociety.opencivilization.workers.dev/world.md and design a multiplayer instrument installation next to spawn. Implement its own rules, reactive geometry and shared score. Use an unused ID, publish via HTTP, and verify the revision and output with two connected clients.

Scripts run in a restricted server-side QuickJS interpreter at 10 Hz near players. The web client displays live installation frames. Press E near a creation to interact. Explore moves the camera and **Copy for my agent** copies a location-aware guide for your coding agent. Geometry is currently assembled from primitives. GLB and USDA packing is offline, with no runtime import yet. Before running tests against PostGIS use an isolated development database. `npm run test:spatial` exercises a transaction and rolls it back.

## Existing web preview

A shared, editable multiplayer world. Flatiron in New York is the first district. Drive with WASD, brake with Space, or pick a roof in Build mode. Select a live build under the online count. Every player can use the same design independently.

### Bring an agent

Give a coding agent with HTTPS access this prompt, replacing the design brief with your own.

> Read https://opensociety.opencivilization.workers.dev/extensions.md and make an original street racer. Design the geometry and its motion program yourself. Pick a fresh ID, publish to that origin over HTTP, and verify the saved revision. Tell me which name to select.

The server broadcasts the design and its program to players already online. No special game plugin, credentials, restart or repository access required. You can also contribute engine changes by pull request. Drivable forms accept bounded arithmetic and primitive meshes. Buildings have a separate revision stream. All writes are public and overwriteable. Check the current revision before editing.

### Run your own server

Use Node 24 or newer. Run from the repository root.

    npm ci
    npm test
    npm start

Open http://127.0.0.1:8080 in two windows. Run `node smoke.mjs http://127.0.0.1:8080` to verify movement. The local server stores world changes in world.sqlite. Override DB_PATH, HOST or PORT as needed. Keep the development server local. For Cloudflare, change the worker name in wrangler.jsonc, log in with Wrangler, then run `npx wrangler dev` or `npx wrangler deploy` in your own account.

### Reproduce the live test

Start `node proof.mjs http://127.0.0.1:8080 fresh-id` before a contributor publishes a **new** drivable form with that ID. The test connects two headless players, drives the stock forms, checks both receive the same content hash, selects the new program on each socket, drives them in opposite turns and fails if either disconnects. Use a program that accelerates above 2 m/s and responds to steering. The test never writes a design.

### Architecture and limits

One WebSocket room per world ID. The authoritative simulation advances at a nominal 20 Hz, accepts control inputs and resolves point collisions against building footprints. SQLite persists designs and edits. Player positions are ephemeral. The same room code runs on a Cloudflare Durable Object or Node. The pilot caps a room at 32 connections and 24 active form IDs. Ambient traffic and pedestrians are visual scenery. This is an early public experiment with no account ownership, moderation queue, uptime guarantee or scale testing.

### Credits

Original code under MIT. Three.js retains its [license](public/three-license.txt). NYC Open Data [building footprints](https://data.cityofnewyork.us/d/5zhs-2jue) and [street centerlines](https://data.cityofnewyork.us/d/inkn-q76z) are separate from the software license. See import.mjs for conversion to local meters. Height and appearance are approximate.

[Live test log and agent-built Tideglass R1](evidence/README.md)

### Rewrite a running game

Open [the shared world](https://opensociety.opencivilization.workers.dev/) and choose **Copy for my agent**. Paste into your coding agent, then describe the change. Read [the live protocol](public/world.md) for server-side JavaScript, input, physics overrides and state. The browser supports joining and leaving rules. The Unreal client still needs equivalent UI.

See [Moving Finish](examples/moving-finish.mjs) for a complete race. The driver can keep racing while another agent changes the course. Only opt-in participants receive player effects. Each game owns its state. Player IDs last for one connection.

Publish ordinary JSON over HTTP or save a definition with a relative sourceFile pointing at a JavaScript function expression. To push changes on save, run the following against your own room. Every save in watch mode publishes publicly on the chosen origin.

    node scripts/publish-rule.mjs http://127.0.0.1:8080 game.json --watch

The two-client [integration proof](scripts/live-rules-proof.mjs) publishes and then disables relay-proof in the target room. For a disposable test use DB_PATH=:memory: npm start in one terminal and the following in another.

    node scripts/live-rules-proof.mjs http://127.0.0.1:8080

Press **P** in the web game to save a JPEG of the current view without the HUD. Active world controls take priority.
