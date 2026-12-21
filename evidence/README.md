# Tideglass R1 live run

Cloudflare Worker version 0e329844-cfdc-422d-b737-cd5a5a754ee9. Two automated WebSocket players ran proof.mjs against the deployed game. A separate coding agent designed the 84-part form and handling expressions, then POSTed its JSON to /extensions while both players were active. There was no deployment during the run. The code in the Worker did not include Tideglass.

[Recorded events](live.jsonl) · [Published design and program](tideglass.json)

Both clients started without Tideglass, received identical revision 1 data, selected it and reported the same two player positions and diverging headings after opposite steering inputs. Session IDs are truncated. The clients did not reconnect. The two players used independent instances of the same form. This test did not simulate two human participants or shared possession of a single car.

A separate browser session rendered the new build notification, switched from the original coupe and drove Tideglass without refreshing. To try it, select Tideglass R1 under the player count and use WASD.

To independently replay, start a fresh local database and run node proof.mjs http://127.0.0.1:8080 tideglass. After both join, POST tideglass.json with expectedRev set to 0 to the local /extensions endpoint. Production already has the form.
