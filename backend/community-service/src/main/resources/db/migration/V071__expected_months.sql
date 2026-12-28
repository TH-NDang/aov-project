-- An announced tournament may be known by the months it is due in long before its days are (spec 04, ADR-096). Those
-- months stand in for the days wherever tournaments are put in order of time; a day, once known, always counts instead.

CREATE FUNCTION tournament.month_start(value text) RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $function$
    SELECT CASE WHEN value ~ '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$'
                THEN make_date(CAST(substr(value, 1, 4) AS int), CAST(substr(value, 6, 2) AS int), 1) END;
$function$;

ALTER TABLE tournament.tournament
    ADD COLUMN expected_from date GENERATED ALWAYS AS (tournament.month_start(content ->> 'expectedFrom')) STORED,
    ADD COLUMN expected_until date GENERATED ALWAYS AS (
        CAST(tournament.month_start(coalesce(content ->> 'expectedUntil', content ->> 'expectedFrom'))
             + interval '1 month' - interval '1 day' AS date)
    ) STORED;

-- The view of V013 with the expected months in it: "announced" alone used to put a tournament at the front of every
-- list, also one that is most of a year away. Its columns stay as they were, as other views read them.
CREATE OR REPLACE VIEW tournament.tournament_window AS
SELECT id, deleted_at, opens_on, closes_on,
       CASE WHEN closes_on IS NULL OR opens_on > CURRENT_DATE + 30 THEN NULL
            ELSE LEAST(closes_on, CURRENT_DATE) END AS entered_on,
       CASE WHEN due AND (opens_on > CURRENT_DATE + 30 OR closes_on < CURRENT_DATE) THEN 2
            WHEN due THEN 1
            ELSE tournament.recency_rank(status, starts_on, ends_on, season_year, CURRENT_DATE) END AS recency_rank,
       CASE WHEN opens_on IS NOT NULL
            THEN tournament.recency_distance(first_day, last_day, season_year, CURRENT_DATE) END AS recency_distance
  FROM (SELECT dated.*, tournament.opens_on(first_day, last_day, season_year) AS opens_on,
               tournament.closes_on(first_day, last_day, season_year) AS closes_on
          FROM (SELECT t.*,
                       CASE WHEN known THEN t.starts_on ELSE t.expected_from END AS first_day,
                       CASE WHEN known THEN t.ends_on ELSE t.expected_until END AS last_day,
                       NOT known AND t.expected_from IS NOT NULL AND t.status NOT IN ('ONGOING', 'FINISHED') AS due
                  FROM tournament.tournament t
                 CROSS JOIN LATERAL (SELECT t.starts_on IS NOT NULL OR t.ends_on IS NOT NULL AS known) days) AS dated
       ) AS placed;

ANALYZE tournament.tournament;
