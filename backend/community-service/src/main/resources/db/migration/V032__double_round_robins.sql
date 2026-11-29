-- Round robins played twice (spec 04, first and second leg, 29/11/2026). Imported plans recorded every league as one
-- leg, even where each pair of teams met twice (among them GCS 2026 Spring and Summer, RPL 2026 Winter and Summer and
-- the first group of AOG Spring 2026). A round-robin stage of one leg whose teams all meet each other exactly twice
-- is set to two legs, in the draft plan and in the published snapshot: 58 stages of 53 plans on 29/11/2026, the same on
-- the laptop and the VPS. A draft that changes moves to a new version, so an editor holding an older copy reloads
-- before saving. Only the stage's `legs` changes; its game updates, teams and matches stay. The plan history stays as
-- it was recorded. A league whose pairs meet three times, or that misses a pair, is left as it is.

-- The stages of a plan, by position from 0, that are a complete double round robin recorded as one leg.
CREATE FUNCTION pg_temp.played_twice(plan jsonb) RETURNS SETOF int LANGUAGE sql IMMUTABLE AS $$
  WITH stage AS (
    SELECT (entry.position - 1)::int AS position, entry.stage ->> 'code' AS code
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(plan -> 'stages') = 'array' THEN plan -> 'stages'
                                     ELSE '[]'::jsonb END) WITH ORDINALITY AS entry(stage, position)
     WHERE entry.stage ->> 'format' = 'ROUND_ROBIN' AND coalesce((entry.stage ->> 'legs')::int, 1) = 1
  ), meeting AS (
    SELECT stage.position,
           least(game.match -> 'a' ->> 'teamId', game.match -> 'b' ->> 'teamId') AS one,
           greatest(game.match -> 'a' ->> 'teamId', game.match -> 'b' ->> 'teamId') AS other,
           count(*) AS times
      FROM stage
      JOIN jsonb_array_elements(CASE WHEN jsonb_typeof(plan -> 'matches') = 'array' THEN plan -> 'matches'
                                     ELSE '[]'::jsonb END) AS game(match)
        ON game.match ->> 'stageCode' = stage.code
     WHERE game.match -> 'a' ->> 'type' = 'TEAM' AND game.match -> 'b' ->> 'type' = 'TEAM'
       AND game.match -> 'a' ->> 'teamId' IS NOT NULL AND game.match -> 'b' ->> 'teamId' IS NOT NULL
       AND game.match -> 'a' ->> 'teamId' <> game.match -> 'b' ->> 'teamId'
     GROUP BY 1, 2, 3
  ), team AS (
    SELECT position, count(DISTINCT id) AS teams
      FROM meeting, LATERAL (VALUES (one), (other)) AS side(id)
     GROUP BY position
  )
  SELECT meeting.position
    FROM meeting JOIN team USING (position)
   GROUP BY meeting.position, team.teams
  HAVING min(times) = 2 AND max(times) = 2 AND team.teams >= 3 AND count(*) = team.teams * (team.teams - 1) / 2
$$;

-- The plan with those stages read as two legs; the same plan when it has none.
CREATE FUNCTION pg_temp.two_legs(plan jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM pg_temp.played_twice(plan)) THEN plan
              ELSE jsonb_set(plan, '{stages}', (
                     SELECT jsonb_agg(CASE WHEN entry.position - 1 IN (SELECT pg_temp.played_twice(plan))
                                           THEN entry.stage || '{"legs": 2}'::jsonb ELSE entry.stage END
                                      ORDER BY entry.position)
                       FROM jsonb_array_elements(plan -> 'stages') WITH ORDINALITY AS entry(stage, position)))
         END
$$;

UPDATE tournament.competition_plan plan
   SET content = pg_temp.two_legs(plan.content),
       version = plan.version + 1
 WHERE pg_temp.two_legs(plan.content) IS DISTINCT FROM plan.content;

UPDATE tournament.competition_plan plan
   SET published_snapshot = jsonb_set(plan.published_snapshot, '{plan}', pg_temp.two_legs(plan.published_snapshot -> 'plan'))
 WHERE jsonb_typeof(plan.published_snapshot -> 'plan') = 'object'
   AND pg_temp.two_legs(plan.published_snapshot -> 'plan') IS DISTINCT FROM plan.published_snapshot -> 'plan';
