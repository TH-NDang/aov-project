-- The contests of single players beside an event (AIC, APL, AOG) get the kind the site now has for them, so they are
-- not taken for one of its qualifiers. That kind has no tier. None of them was published on 24/12/2026.
CREATE TEMP TABLE solo_event ON COMMIT DROP AS
SELECT id
  FROM tournament.tournament
 WHERE content ->> 'name' ~* '\m1v1\M'
   AND content ->> 'competitionType' IS DISTINCT FROM 'SOLO';

UPDATE tournament.tournament event
   SET content = (event.content - 'tierPin') || '{"competitionType":"SOLO","tier":"UNKNOWN"}',
       version = event.version + 1
  FROM solo_event solo
 WHERE event.id = solo.id;

UPDATE tournament.competition_plan plan
   SET published_snapshot = jsonb_set(plan.published_snapshot, '{tournament}',
           ((plan.published_snapshot -> 'tournament') - 'tierPin') || '{"competitionType":"SOLO","tier":"UNKNOWN"}')
  FROM solo_event solo
 WHERE plan.id = solo.id AND plan.published_snapshot IS NOT NULL;
