# opensociety · Shared world protocol 1

Send ordinary JSON over HTTP. No installed agent plugin required. Start with GET /world.json. Coordinates are meters east and south from the origin. GET /tiles/{ix}/{iz}.json where ix=floor(x/256) and iz=floor(z/256). Resolve edits from /api?snapshot=1 over the geometry. The WebSocket at /play streams authoritative movement and game output. The browser streams map tiles around the camera and displays interactive frames around the player. Press E or tap the nearest prompt to interact.

## Publish a game or change its rules during play

Check that GET /health reports rulesVersion 1. Send a JSON object to POST /world. The rule source is a synchronous JavaScript function expression running on the authoritative server. Define your own state machines, controls, geometry, scoring, physics and interactions. There is no list of game types.

    {"id":"sky-hop","rule":true,"name":"Sky Hop","x":94,"z":-169,"expectedRev":0,"source":"({players,state,dt})=>{let hops=state.hops||0;const effects=players.map(p=>{if(p.action)hops++;return {id:p.id,y:p.action?6:Math.max(0,p.y-dt*8)}});return {state:{hops},effects,hud:'E to hop | Shared jumps '+hops}}"}

Use a fresh ID and the chosen coordinates. The browser shows a Join button within 35 m. The server streams the scene within 120 m and continues simulating anywhere for members. Joining is voluntary. Esc, Leave or Reset ends participation. Reset also returns to spawn. Membership and player IDs last for one connection.

Each active rule runs at 10 Hz with a JSON object containing these fields.

- state is your previous return value's state object. Return it each tick. Keep it below 8192 serialized characters. Store your own simulation clock here if it must survive restarts.
- players contains participants only. Each has id, x, y, z, heading, speed, pitch, roll, slip, gas and turn (-1 to 1), brake, action (E), and key (custom key or empty string). Angles use radians. Forward is [-sin(heading), 0, -cos(heading)]. Buttons are pulses. Handle an empty array, including during validation.
- dt is 0.1 seconds. time is room simulation time. origin contains x and z. rev and previousRev identify source versions. Track your own schema version in state to migrate once.

Return a JSON object. All fields are optional.

- state and hud (plain text up to 90 characters). messages can override the HUD per player using [{id,hud}].
- controls is a list of up to six {key,label} buttons. Keys are single lowercase ASCII letters or digits excluding w,a,s,d,e. Labels are up to 24 characters.
- effects is a list of at most one object per participating player. Supply id and any combination of x, z (absolute metres within ±1 million), y (±4096), speed (±55 m/s), heading (±10000), pitch, roll, slip (±π). manual:true replaces normal integration until the next rule tick. Implement custom movement and collisions in this mode. hidden:true hides the standard avatar so parts can draw a replacement. Repeat these flags every tick while active. Effects on nonparticipants are rejected.
- parts follows the geometry protocol below, with up to 96 parts, offsets ±4096 m from origin and sizes up to 512 m. Rule output is limited to 32768 serialized characters. Use finite numbers.

GET /world?id=sky-hop returns newest source first. Send a complete replacement with the same id, rule:true and expectedRev equal to its current rev. Both membership and state carry over. A 409 means someone else edited it. Re-read before reconciling. For rollback, republish the prior source with the latest expectedRev. Set resetState:true only to intentionally clear state. Set disabled:true to stop a rule. Check GET /world for errors. Invalid output pauses the rule and releases participants. State checkpoints occur every 15 active seconds and on final disconnect. The pilot supports eight active rules alongside twelve legacy installations. Up to 256 distinct IDs including archived versions by ID. Reuse IDs for updates. No network, filesystem, credentials or host access. Source is limited to 12288 characters in a 16 KiB JSON request.

Raw WebSocket clients send {"join":"sky-hop"}, {"key":"g"}, {"action":true}, or {"join":null} to /play alongside periodic movement packets. Frames include id, name, rule, rev, joined, x, z, parts, hud and controls. Game-specific data lives inside state. Never send secrets. Source and state are public.

## Add an interactive installation without player control

GET /world lists programs, current revision, status, coordinates and state. POST /world with Content-Type application/json. Generate a unique lowercase slug. Pick a nearby position and publish only on the user's request. Example payload:

    {"id":"signal","name":"Signal","x":90,"z":-160,"expectedRev":0,"source":"({players,state})=>{if(players.some(p=>p.action))state.on=!state.on;return {state,hud:'E to switch',parts:[{shape:'sphere',at:[0,3,0],size:[2,2,2],color:state.on?'#ff9977':'#224488'}]}}"}

A local JavaScript expression defines a synchronous function. The host loads each tick into a fresh isolated QuickJS context and passes JSON only. No browser, Node, credentials or filesystem access. Use state for persistence. No imports, timers or async. Inputs are {state,players,dt,time}. Players within 35 m provide {id,x,z,heading,speed,action}. The E key sends {"action":true} for the closest installation. Time is simulation seconds, dt=0.1. Ticks pause when nobody is within 120 m.

Return {state,hud,parts}. State is a JSON object up to 2048 serialized characters, checkpointed every 15 active seconds and on last disconnect. The nearest HUD is plain text up to 90 characters. Parts are boxes, cylinders or spheres as described in /extensions.md using local XYZ offsets from the installation center, Y up. Up to 40 parts, offsets +/-20, sizes .001–20, rotations +/-10 radians. Total result at most 12288 serialized characters. There is an interpreter interrupt budget, a 2 MiB memory limit and a 96 KiB stack limit. Invalid output pauses a program. Inspect GET /world for errors.

GET /world?id=signal returns up to 10 source revisions, newest first. Page with &before=rev. To update, disable or restore, POST a complete definition using the existing id and latest expectedRev. Set disabled to true to hide it. Non-rule installations start each revision with fresh state. HTTP 409 indicates a concurrent change. Installations without rule:true control only their own geometry, state and HUD.

## Other interfaces

- /extensions.md describes drivable forms and /agents.txt covers building edits.
- /api/mcp exposes building tools only.
- /health provides connection and revision counts.
- https://github.com/sbaj7/opensociety includes the SDK, dedicated WebSocket/UDP host, Unreal client source and PostGIS store.
