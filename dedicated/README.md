# Standalone multiplayer host

Run from the repository root with Node 24 and npm. The server uses the same simulation and program interpreter as the Cloudflare room, with an optional IPv4 UDP control channel for native clients. No account or paid service is needed for a local session.

    npm ci
    node --test dedicated/server.test.mjs
    HOST=127.0.0.1 PORT=8080 UDP_PORT=8080 DB_PATH=world.sqlite node dedicated/server.mjs

Visit http://127.0.0.1:8080 or connect to ws://127.0.0.1:8080/play. Send SIGTERM to stop. Set HOST to a private IPv4 address for a trusted LAN or VPN. Use one process per world database. The default SQLite file is local and separate from the public deployment. The service does not synchronize separate hosts.

## Wire format

1. Connect to /play over WebSocket. The initial JSON message has the standard self ID and snapshot plus a private udp object with port and token. Never publish or log this token. Clients without UDP support may ignore it.
2. From one stable UDP socket send UTF-8 JSON to the same host and announced UDP port. Example with a placeholder token

       {"token":"<session token>","seq":1,"gas":1,"turn":0,"brake":false}

   Sequence numbers are positive safe integers increasing over the lifetime of the WebSocket session. The first accepted datagram pins the IP and port. Duplicate, stale, invalid and mismatched packets are dropped. Reconnect with a new WebSocket if the UDP endpoint changes. Gas and turn must each be -1, 0 or 1. Brake must be boolean. Send the complete current input at 20 Hz even when unchanged. Client position and velocity are ignored.
3. Keep the WebSocket open for all snapshots, world programs, updates and reliable selections, resets and interactions. UDP is input-only. Avoid sending both WebSocket and UDP movement at the same time. Use WebSocket-only mode when UDP isn't available. An inactive input stream brakes after 700 ms and disconnects after 30 seconds.

## Limits and deployment

The dedicated server supports 32 concurrent sessions, 192 bytes per datagram, 128 bytes per WebSocket input and 4,000 datagrams per second in aggregate. The WebSocket and UDP transports carry plaintext locally. Use a private encrypted network to protect both. Do not expose the raw UDP port publicly. A TLS proxy alone only protects HTTP and WebSocket traffic. A Workers deployment cannot forward this UDP endpoint. Put the HTTP API behind an ingress with request limits before public use.

The start function accepts host, port, udpPort, dbPath, an optional preconfigured Room and an optional async api(request, room) handler. Return a Response to handle a request or undefined for the existing Room API. Use port 0 for ephemeral TCP and UDP ports. The returned instance exposes port, udpPort, room and async close().
