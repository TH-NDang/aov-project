-- The competitions a plan takes teams from by their places: those its berths name and those its entrants came through
-- (spec 04, berths and entrants' sources). A competition's page lists the later competitions that take teams from its
-- places; these columns let it find them without opening every plan. One for the draft, one for the copy readers see.
ALTER TABLE tournament.competition_plan
    ADD COLUMN source_ids uuid[] GENERATED ALWAYS AS (
        tournament.document_ids(content -> 'berths', 'tournamentId')
        || tournament.document_ids(jsonb_path_query_array(content, '$.entrants[*].source'), 'tournamentId')) STORED,
    ADD COLUMN published_source_ids uuid[] GENERATED ALWAYS AS (
        tournament.document_ids(published_snapshot #> '{plan,berths}', 'tournamentId')
        || tournament.document_ids(jsonb_path_query_array(published_snapshot, '$.plan.entrants[*].source'),
                                   'tournamentId')) STORED;

CREATE INDEX competition_plan_sources ON tournament.competition_plan USING gin (source_ids);
CREATE INDEX competition_plan_published_sources ON tournament.competition_plan USING gin (published_source_ids);
