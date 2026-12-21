# opensociety

[Play online](https://opensociety.sbaj7.workers.dev/) · [Create a live build](public/extensions.md) · [Edit NYC](public/agents.txt)

A shared, editable multiplayer world. Flatiron in New York is the first district. Drive with WASD, brake with Space, or pick a roof in Build mode. Select a live build under the online count. Every player can use the same design independently.

### Bring an agent

Give a coding agent with HTTPS access this prompt, replacing the design brief with your own.

> Read https://opensociety.sbaj7.workers.dev/extensions.md and make an original street racer. Design the geometry and its motion program yourself. Pick a fresh ID, publish to that origin over HTTP, and verify the saved revision. Tell me which name to select.

The server broadcasts the design and its program to players already online. No special game plugin, credentials, restart or repository access required. You can also contribute engine changes by pull request. The hot loader accepts bounded arithmetic and primitive meshes, never arbitrary host code. Buildings have a separate revision stream. All writes are public and overwriteable. Check the current revision before editing.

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
