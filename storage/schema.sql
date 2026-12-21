CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS world;
REVOKE CREATE ON SCHEMA world FROM PUBLIC;

-- Cartesian engine metres (east, south). SRID 0 avoids mislabelling these as geographic degrees.
CREATE TABLE IF NOT EXISTS world.lots (
  id bigint PRIMARY KEY,
  h integer NOT NULL CHECK (h BETWEEN 1 AND 500),
  color text NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  p jsonb NOT NULL,
  geom geometry(MultiPolygon,0) NOT NULL CHECK (NOT ST_IsEmpty(geom) AND ST_IsValid(geom))
);
CREATE INDEX IF NOT EXISTS lots_spatial ON world.lots USING gist(geom);
CREATE TABLE IF NOT EXISTS world.roads (
  id bigint PRIMARY KEY,
  label text NOT NULL,
  p jsonb NOT NULL,
  geom geometry(LineString,0) NOT NULL CHECK (NOT ST_IsEmpty(geom))
);
CREATE INDEX IF NOT EXISTS roads_spatial ON world.roads USING gist(geom);

-- A transactional counter serializes edits in commit order; rollback cannot skip a cursor.
CREATE TABLE IF NOT EXISTS world.clock (
  singleton boolean PRIMARY KEY CHECK (singleton),
  revision bigint NOT NULL CHECK (revision >= 0)
);
INSERT INTO world.clock VALUES (true,0) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS world.revisions (
  rev bigint PRIMARY KEY CHECK (rev > 0),
  lot bigint NOT NULL REFERENCES world.lots(id),
  height integer NOT NULL CHECK (height BETWEEN 0 AND 500),
  color text NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  tiers jsonb NOT NULL DEFAULT '[]',
  written_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS lot_history ON world.revisions(lot,rev DESC);

CREATE OR REPLACE FUNCTION world.edit(
  p_lot bigint,p_expected bigint,p_height integer,p_color text,p_tiers jsonb DEFAULT '[]'
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  actual bigint; next_rev bigint; t jsonb; total integer := 0;
BEGIN
  IF p_expected IS NULL OR p_expected < 0 OR p_height IS NULL OR p_height NOT BETWEEN 0 AND 500
     OR p_color IS NULL OR p_color !~ '^#[0-9A-Fa-f]{6}$'
     OR jsonb_typeof(p_tiers) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'invalid edit' USING ERRCODE='22023';
  END IF;
  IF jsonb_array_length(p_tiers)>12 THEN
    RAISE EXCEPTION 'too many tiers' USING ERRCODE='22023';
  END IF;
  FOR t IN SELECT value FROM jsonb_array_elements(p_tiers) LOOP
    IF jsonb_typeof(t) IS DISTINCT FROM 'object' OR NOT (t ?& ARRAY['height','scale','color'])
       OR jsonb_typeof(t->'height') <> 'number' OR (t->>'height') !~ '^[1-9][0-9]{0,2}$'
       OR jsonb_typeof(t->'scale') <> 'number' OR (t->>'scale')::numeric NOT BETWEEN 0.15 AND 1
       OR t->>'color' !~ '^#[0-9A-Fa-f]{6}$' OR jsonb_typeof(t->'color') <> 'string'
       OR t - ARRAY['height','color','scale'] <> '{}'::jsonb THEN
      RAISE EXCEPTION 'invalid tier' USING ERRCODE='22023';
    END IF;
    total := total+(t->>'height')::int;
  END LOOP;
  IF total>0 AND total<>p_height THEN
    RAISE EXCEPTION 'tiers must sum to height' USING ERRCODE='22023';
  END IF;

  PERFORM 1 FROM world.lots WHERE id=p_lot FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown lot' USING ERRCODE='22023'; END IF;
  SELECT coalesce(max(rev),0) INTO actual FROM world.revisions WHERE lot=p_lot;
  IF actual<>p_expected THEN
    RETURN jsonb_build_object('error','Revision conflict','current',actual);
  END IF;
  UPDATE world.clock SET revision=revision+1 WHERE singleton RETURNING revision INTO next_rev;
  INSERT INTO world.revisions(rev,lot,height,color,tiers) VALUES(next_rev,p_lot,p_height,p_color,p_tiers);
  RETURN jsonb_build_object('rev',next_rev,'lot',p_lot,'height',p_height,'color',p_color,'tiers',p_tiers);
END $$;

CREATE OR REPLACE FUNCTION world.restore(p_lot bigint,p_expected bigint,p_target bigint)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE r record;
BEGIN
  IF p_target=0 THEN
    SELECT h AS height,color,'[]'::jsonb AS tiers INTO r FROM world.lots WHERE id=p_lot;
  ELSE
    SELECT height,color,tiers INTO r FROM world.revisions WHERE lot=p_lot AND rev=p_target;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown target revision for lot' USING ERRCODE='22023'; END IF;
  RETURN world.edit(p_lot,p_expected,r.height,r.color,r.tiers);
END $$;

CREATE OR REPLACE FUNCTION world.history(p_lot bigint,p_before bigint DEFAULT 9223372036854775807)
RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_agg(q ORDER BY rev DESC),'[]') FROM (
    SELECT rev,lot,height,color,tiers FROM world.revisions
    WHERE lot=p_lot AND rev<p_before ORDER BY rev DESC LIMIT 50
  ) q
$$;

CREATE OR REPLACE FUNCTION world.changes(p_after bigint DEFAULT 0)
RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_agg(q ORDER BY rev),'[]') FROM (
    SELECT rev,lot,height,color,tiers FROM world.revisions
    WHERE rev>p_after ORDER BY rev LIMIT 500
  ) q
$$;

-- Return full geometries for clients to deduplicate at tile edges.
CREATE OR REPLACE FUNCTION world.tile(west float8,south float8,east float8,north float8)
RETURNS jsonb LANGUAGE plpgsql STABLE STRICT AS $$
DECLARE bbox geometry;
BEGIN
  IF NOT (west<east AND north<south AND east-west<=4096 AND south-north<=4096) THEN
    RAISE EXCEPTION 'expected west < east, north < south, maximum span 4096 metres' USING ERRCODE='22023';
  END IF;
  bbox:=ST_MakeEnvelope(west,north,east,south,0);
  RETURN jsonb_build_object(
    'revision',(SELECT revision FROM world.clock WHERE singleton),
    'lots',(SELECT coalesce(jsonb_agg(jsonb_build_object(
       'id',l.id,'p',l.p,'h',l.h,'height',coalesce(r.height,l.h),'color',coalesce(r.color,l.color),
       'rev',coalesce(r.rev,0),'tiers',coalesce(r.tiers,'[]')) ORDER BY l.id),'[]')
       FROM world.lots l LEFT JOIN LATERAL (
         SELECT * FROM world.revisions WHERE lot=l.id ORDER BY rev DESC LIMIT 1
       ) r ON true WHERE ST_Intersects(l.geom,bbox)),
    'roads',(SELECT coalesce(jsonb_agg(jsonb_build_array(label,p) ORDER BY id),'[]')
       FROM world.roads WHERE ST_Intersects(geom,bbox))
  );
END $$;

CREATE OR REPLACE FUNCTION world.since(afterRev bigint DEFAULT 0)
RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT world.changes(afterRev)
$$;

CREATE OR REPLACE FUNCTION world.snapshot()
RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_agg(q ORDER BY rev),'[]') FROM (
    SELECT DISTINCT ON (lot) rev,lot,height,color,tiers FROM world.revisions ORDER BY lot,rev DESC
  ) q
$$;
