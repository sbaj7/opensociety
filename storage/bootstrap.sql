\set ON_ERROR_STOP on
BEGIN;
\ir schema.sql
CREATE TEMP TABLE city_stage (payload jsonb) ON COMMIT DROP;
-- Read the local compact, single-line JSON. CSV with control separators preserves backslashes.
\copy city_stage FROM 'public/city.json' WITH (FORMAT csv, DELIMITER E'\x01', QUOTE E'\x02')
INSERT INTO world.lots(id,h,color,p,geom)
SELECT (l->>'id')::bigint,(l->>'h')::int,
  (ARRAY['#dfa38a','#edd6b7','#bc8175','#adbed2','#d9b6a4'])[1+mod((l->>'id')::bigint,5)::int],
  l->'p',ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(
    jsonb_build_object('type','Polygon','coordinates',jsonb_build_array(l->'p'))),0)),3))
FROM city_stage CROSS JOIN LATERAL jsonb_array_elements(payload->'lots') AS e(l)
ON CONFLICT(id) DO NOTHING;
INSERT INTO world.roads(id,label,p,geom)
SELECT ord,road->>0,road->1,ST_SetSRID(ST_GeomFromGeoJSON(
    jsonb_build_object('type','LineString','coordinates',road->1)),0)
FROM city_stage CROSS JOIN LATERAL jsonb_array_elements(payload->'roads') WITH ORDINALITY AS e(road,ord)
ON CONFLICT(id) DO NOTHING;
CREATE TEMP TABLE seed_stage(payload jsonb) ON COMMIT DROP;
\copy seed_stage FROM 'src/genesis.json' WITH (FORMAT csv, DELIMITER E'\x01', QUOTE E'\x02')
DO $$
DECLARE r record; result jsonb;
BEGIN
 IF (SELECT revision FROM world.clock WHERE singleton)=0 THEN
  FOR r IN SELECT e.* FROM seed_stage CROSS JOIN LATERAL jsonb_to_recordset(payload)
      AS e(rev bigint,lot bigint,height integer,color text,tiers jsonb) ORDER BY e.rev LOOP
   result:=world.edit(r.lot,coalesce((SELECT max(rev) FROM world.revisions WHERE lot=r.lot),0),
                      r.height,r.color,coalesce(r.tiers,'[]'));
   IF (result->>'rev')::bigint IS DISTINCT FROM r.rev THEN RAISE EXCEPTION 'bad seed revision %',r.rev; END IF;
  END LOOP;
 END IF;
END $$;
ANALYZE world.lots;
ANALYZE world.roads;
COMMIT;
