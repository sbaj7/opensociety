# Tideglass R1 live run

Cloudflare Worker version 0e329844-cfdc-422d-b737-cd5a5a754ee9. Two automated WebSocket players ran proof.mjs against the deployed game. A separate coding agent designed the 84-part form and handling expressions, then POSTed its JSON to /extensions while both players were active. There was no deployment during the run. The code in the Worker did not include Tideglass.

[Recorded events](live.jsonl) · [Published design and program](tideglass.json)

Both clients started without Tideglass, received identical revision 1 data, selected it and reported the same two player positions and diverging headings after opposite steering inputs. Session IDs are truncated. The clients did not reconnect. The two players used independent instances of the same form. This test did not simulate two human participants or shared possession of a single car.

A separate browser session rendered the new build notification, switched from the original coupe and drove Tideglass without refreshing. To try it, select Tideglass R1 under the player count and use WASD.

To independently replay, start a fresh local database and run node proof.mjs http://127.0.0.1:8080 tideglass. After both join, POST tideglass.json with expectedRev set to 0 to the local /extensions endpoint. Production already has the form.

## Interactive game program

[Pulse Gate](../examples/pulse-gate.json) came from the same independent contributor. It defines its own timing, scoring, geometry and input handling in JavaScript. Two protocol clients connected to the local PostGIS server before publication, then saw the same 37 parts and the same result from one action. See the [local run](spatial-game.jsonl). This checks server output, not rendering in Unreal.

To replay, run `node runtime/live-check.mjs http://127.0.0.1:8090 pulse-gate` against a fresh instance. After both sessions join, POST examples/pulse-gate.json to /world with Content-Type application/json. Use a new ID if it already exists.

### Cloudflare verification

On the [public room](https://opensociety.sbaj7.workers.dev/health), Worker version 9c844aac-fa35-4e22-9130-6f02338c299d, the contributor agent POSTed [Pulse Gate](https://opensociety.sbaj7.workers.dev/world?id=pulse-gate) during two live protocol sessions. Both received 37 parts and the same MISS response to one action, with zero reconnects and no engine redeploy between join and interaction. [Public test output](cloud-game.jsonl). This does not establish in-engine playability or scalability.
