# opensociety native client

This is a UE 5.5 C++ client. It connects directly to the same room as browser players. No web view, imported binary assets, or Epic source files are included. The server owns movement and edits. The Unreal actors are local projections of WebSocket snapshots, with interpolation between updates.

## Build

Install Unreal Engine 5.5 with its supported C++ toolchain. In this directory set UE_ROOT to the engine installation root (the folder containing Engine). For macOS with full Xcode installed:

```sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
"$UE_ROOT/Engine/Build/BatchFiles/Mac/Build.sh" OpenSocietyEditor Mac Development -Project="$PWD/OpenSociety.uproject" -WaitMutex
"$UE_ROOT/Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor" "$PWD/OpenSociety.uproject" -game -log
```

On Windows use Engine/Build/BatchFiles/Build.bat with OpenSocietyEditor Win64 Development and the absolute project path. Launch the project in UnrealEditor.exe and select standalone play. OpenSocietyServer.Target.cs is a build target for a source-built engine only. It does not replace the authoritative room service. Do not host an Unreal listen server for this client.

## Exercise

- Default origin is the live public room. To use a trusted local room, append `-WorldOrigin=http://127.0.0.1:8080` to the Unreal launch command. Start the room before launching. Only use trusted origins that conform to the protocol.
- Drive with WASD. Space brakes. R resets. V cycles live forms, E invokes the closest installation. Look for the connection banner and Flatiron skyline. Start another client and check both see movement, a new design, and edits to a visible lot.
- On a server providing 256 m map sections, the client requests /tiles/{ix}/{iz}.json around the driver by default. Use `-NoStreamTiles` for a host without this endpoint. Cells use floor division, including negative coordinates. The initial district still loads via /city.json. The driver fetches the surrounding 3×3 cells, retaining a 5×5 buffer and the original district. Missing cells retry after 2, 4, 8, 16, 32 then 64 seconds. Shared lot IDs and identical road segments are drawn once.
- A world meter is 100 UE centimeters. East maps to UE +Y, south to -X. The client draws footprint extrusions, roads, and server-defined model parts. It does not run contributor code, simulate collisions independently, or reproduce browser traffic.
- Run `python3 check.py` for source and fixture sanity checks. These do not compile or launch Unreal. UE is unavailable in the initial development environment, so compilation, packaging and in-engine play remain unverified.
