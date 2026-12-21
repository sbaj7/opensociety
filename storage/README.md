# opensociety spatial store

Run the following from the repository root. Use a dedicated database and a setup role allowed to create PostGIS. With an existing PostgreSQL installation, configure libpq using PGHOST, PGPORT, PGUSER, PGDATABASE and a password file. Alternatively supply DATABASE_URL.

```sh
storage/bootstrap.sh --test
```

For an isolated local database, set POSTGRES_PASSWORD in the shell. The Compose file builds PostgreSQL 17 with PostGIS from the project's Dockerfile and persists data in a named volume. The default host binding is 127.0.0.1 on port 55432. Set PGPORT to override. Use docker-compose in place of docker compose for standalone Compose installations.

```sh
docker compose -f storage/compose.yaml up --build -d --wait
docker compose -f storage/compose.yaml exec -T db psql -X -U opensociety -d opensociety -f storage/bootstrap.sql -f storage/test.sql
```

The bootstrap reads compact, single-line JSON files from the client filesystem. The current NYC map is immutable base geometry. Re-running inserts missing IDs and skips existing IDs. Seed revisions are imported from src/genesis.json only on an empty ledger. Tests use the bundled NYC fixtures and roll back all test edits.

## Queries

```sql
SELECT world.tile(20,60,80,-65);
SELECT world.history(507159);
SELECT world.since(0);
SELECT world.snapshot();
```

Tile arguments are west, south, east, north in engine meters relative to the origin in public/world.json. South increases along the second axis. The maximum extent per axis is 4096 meters. Results include complete intersecting geometries, the global revision, base lot height h, current height, color, tiers and per-lot rev. Zero height denotes demolition. Deduplicate boundary lots by id and roads by their label and point sequence. Start polling since(tile.revision) for ascending batches of up to 500 edits. Use history(lot, before) to page backwards with an exclusive cursor, up to 50 per call.

Call world.edit(lot, expected, height, color, tiers) with the latest **lot** revision or zero for an untouched lot. Tiers default to an empty array. Use world.restore(lot, expected, target) to append a copy of an earlier version or restore the original with target zero. Both functions return the saved edit or a JSON conflict object containing error and current. Invalid input raises a SQL exception. The write path locks the lot and increments a global transactional counter, so other readers never miss an earlier uncommitted revision. Keep transactions short and use PostgreSQL's default READ COMMITTED isolation.

Expose these functions through the application server. Do not expose database credentials or grant public access to the database. This schema covers the NYC lots and streets, with vehicle simulation and player sessions handled separately.

## Incremental NYC imports

With the same database variables configured, run the following command from the repository root. Arguments are west, south, east, north in longitude/latitude degrees, unlike the meter coordinates used by world.tile.

```sh
node storage/import-nyc.mjs -74.001 40.731 -73.977 40.753
```

The CLI fetches complete features intersecting the box from NYC Open Data building footprints (5zhs-2jue) and mapped roads (inkn-q76z). It uses the same local projection and outer building rings as import.mjs. Existing building IDs and edits stay untouched. Roads keep their full geometry across box edges. Matching labels with equivalent geometry are skipped, even when the coordinate order is reversed. New road IDs are negative to avoid collision with positive seed indices. Split any box over 10,000 features per dataset into smaller overlapping boxes.

Imports add geometry without advancing the building edit cursor. Refresh loaded tiles after an import and reload any process that caches map geometry in memory. This importer does not reconcile changes or deletions from newer upstream surveys.

## One-command local dedicated stack

From the repository root, supply a fresh development password via the POSTGRES_PASSWORD environment variable, then run

    docker compose -f storage/compose.yaml -f storage/server.yaml up -d --build
    node smoke.mjs http://127.0.0.1:8090

This starts the isolated PostgreSQL service, waits for the schema and base fixtures and launches the authoritative server on TCP and UDP port 8090. The database is bound to loopback port 55432. Use GAME_PORT and PGPORT for alternate host ports. For different hosts, keep UDP inside a trusted network. This stack is separate from the public Worker. Run the incremental import against this database to include the outer district, then restart the server to rebuild its collision index.

    docker compose -f storage/compose.yaml -f storage/server.yaml down

Named volumes keep PostgreSQL geometry and local program checkpoints across restarts.
