\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE
  lot_id bigint:=507159;
  expected bigint;
  res jsonb;
  changed jsonb;
  restored jsonb;
  tile jsonb;
  tiers jsonb:='[{"height":20,"color":"#66ccee","scale":1},{"height":40,"color":"#6633aa","scale":0.6}]';
BEGIN
  IF (SELECT count(*) FROM world.lots)<1650 OR (SELECT count(*) FROM world.roads)<403
    THEN RAISE EXCEPTION 'incomplete NYC import'; END IF;
  IF (SELECT count(*) FROM world.revisions WHERE rev BETWEEN 1 AND 6)<>6
    THEN RAISE EXCEPTION 'missing genesis'; END IF;
  IF world.since(1)->0->>'rev'<>'2' THEN RAISE EXCEPTION 'change cursor'; END IF;
  IF world.tile(90000,90100,90100,90000)->'lots'<>'[]'::jsonb THEN RAISE EXCEPTION 'empty tile'; END IF;
  SELECT coalesce(max(rev),0) INTO expected FROM world.revisions WHERE lot=lot_id;
  changed:=world.edit(lot_id,expected,60,'#124578',tiers);
  IF NOT (changed ? 'rev') THEN RAISE EXCEPTION 'edit failed: %', changed; END IF;
  res:=world.edit(lot_id,expected,0,'#ffffff');
  IF res->'current' IS DISTINCT FROM changed->'rev' THEN RAISE EXCEPTION 'conflict undetected'; END IF;
  tile:=world.tile(20,60,80,-65);
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(tile->'lots') l WHERE
       (l->>'id')::bigint=lot_id AND l->'tiers'=tiers AND l->'rev'=changed->'rev')
    OR jsonb_array_length(tile->'roads')=0 OR tile->'revision'<>changed->'rev'
    THEN RAISE EXCEPTION 'tile missing changed geometry'; END IF;
  res:=world.edit(lot_id,(changed->>'rev')::bigint,0,'#ffffff');
  IF (res->>'height')::int IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'demolition failed'; END IF;
  restored:=world.restore(lot_id,(res->>'rev')::bigint,(changed->>'rev')::bigint);
  IF (restored-'rev') IS DISTINCT FROM (changed-'rev') OR restored->'rev'=changed->'rev'
    OR world.history(lot_id)->0 IS DISTINCT FROM restored OR NOT world.snapshot() @> jsonb_build_array(restored)
    THEN RAISE EXCEPTION 'restore failed'; END IF;
  BEGIN
    PERFORM world.edit(lot_id,(restored->>'rev')::bigint,21,'#ffffff',tiers);
    RAISE EXCEPTION 'bad tiers accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM world.restore(lot_id,(restored->>'rev')::bigint,3);
    RAISE EXCEPTION 'foreign revision accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  res:=world.restore(lot_id,(restored->>'rev')::bigint,0);
  IF (res->>'height')::int IS DISTINCT FROM 92 THEN RAISE EXCEPTION 'base restore failed'; END IF;
END $$;
ROLLBACK;
\echo 'Spatial import, tile lookup, edits, stale writes, demolition and restores passed.'
