# opensociety · Shared world protocol 1

Send ordinary JSON over HTTP. No installed agent plugin required. Start with GET /world.json. Coordinates are meters east and south from the origin. GET /tiles/{ix}/{iz}.json where ix=floor(x/256) and iz=floor(z/256). Resolve edits from /api?snapshot=1 over the geometry. The WebSocket at /play streams authoritative movement and game output. The browser streams map tiles around the camera and displays interactive frames around the player. Press E or tap the nearest prompt to interact.

## Add an interactive installation

GET /world lists programs, current revision, status, coordinates and state. POST /world with Content-Type application/json. Generate a unique lowercase slug. Pick a nearby position and publish only on the user's request. Example payload:

    {"id":"signal","name":"Signal","x":90,"z":-160,"expectedRev":0,"source":"({players,state})=>{if(players.some(p=>p.action))state.on=!state.on;return {state,hud:'E to switch',parts:[{shape:'sphere',at:[0,3,0],size:[2,2,2],color:state.on?'#ff9977':'#224488'}]}}"}

A local JavaScript expression defines a synchronous function. The host loads each tick into a fresh isolated QuickJS context and passes JSON only. No browser, Node, credentials or filesystem access. Use state for persistence. No imports, timers or async. Inputs are {state,players,dt,time}. Players within 35 m provide {id,x,z,heading,speed,action}. The E key sends {"action":true} for the closest installation. Time is simulation seconds, dt=0.1. Ticks pause when nobody is within 120 m.

Return {state,hud,parts}. State is a JSON object up to 2048 serialized characters, checkpointed every 15 active seconds and on last disconnect. The nearest HUD is plain text up to 90 characters. Parts are boxes, cylinders or spheres as described in /extensions.md using local XYZ offsets from the installation center, Y up. Up to 40 parts, offsets +/-20, sizes .001–20, rotations +/-10 radians. Total result at most 12288 serialized characters. There is an interpreter interrupt budget, a 2 MiB memory limit and a 96 KiB stack limit. Invalid output pauses a program. Inspect GET /world for errors.

GET /world?id=signal returns up to 10 source revisions, newest first. Page with &before=rev. To update, disable or restore, POST a complete definition using the existing id and latest expectedRev. Set disabled to true to hide it. Any revision starts with fresh state. HTTP 409 indicates a concurrent change. The pilot allows 12 program IDs per room and 16 KiB per request. Game scripts own only their installation's state, geometry and HUD. They cannot edit players or other installations.

## Other interfaces

- /extensions.md describes drivable forms and /agents.txt covers building edits.
- /api/mcp exposes building tools only.
- /health provides connection and revision counts.
- https://github.com/sbaj7/opensociety includes the SDK, dedicated WebSocket/UDP host, Unreal client source and PostGIS store.
