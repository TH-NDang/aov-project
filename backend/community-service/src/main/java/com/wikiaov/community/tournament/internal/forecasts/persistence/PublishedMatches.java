package com.wikiaov.community.tournament.internal.forecasts.persistence;

import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastCompetition;
import com.wikiaov.community.tournament.internal.forecasts.domain.ForecastGame;
import jakarta.persistence.EntityManager;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectReader;
import tools.jackson.databind.json.JsonMapper;

/**
 * The published competitions and games, cut down to what forecasts read. The versions open no snapshot, so a reader can
 * keep what it read and open only what was published since. Native SQL because it takes parts of the jsonb snapshots.
 */
@Repository
public class PublishedMatches {
    private static final String COMPETITIONS = """
        SELECT CAST(jsonb_build_object('id', p.id, 'type', part.tournament->'competitionType',
                      'status', part.tournament->'status', 'startsOn', part.tournament->'startsOn',
                      'matches', part.plan->'matches', 'resolved', part.resolved,
                      'teams', (SELECT jsonb_object_agg(team.key, jsonb_build_object(
                                         'region', team.value->'region', 'country', team.value->'country'))
                                  FROM jsonb_each(part.teams) AS team),
                      'starters', (SELECT jsonb_object_agg(roster."teamId", roster.players)
                                     FROM (SELECT line."teamId", jsonb_agg(line."playerId") AS players
                                             FROM jsonb_to_recordset(coalesce(part.rosters, '[]'))
                                                  AS line("teamId" text, "playerId" text, status text)
                                            WHERE line.status = 'ACTIVE' AND line."teamId" IS NOT NULL
                                              AND line."playerId" IS NOT NULL
                                            GROUP BY line."teamId") AS roster)) AS text)
          FROM tournament.competition_plan p
         CROSS JOIN LATERAL jsonb_to_record(p.published_snapshot)
               AS part(tournament jsonb, plan jsonb, teams jsonb, rosters jsonb, resolved jsonb)
         WHERE p.published_at IS NOT NULL AND p.id = ANY(CAST(:ids AS uuid[]))
        """;

    /** A hero of the wiki is told by its id alone; there are ten in each of thousands of games. */
    private static final String GAMES = """
        SELECT CAST(jsonb_build_object('id', g.id, 'seriesId', content."seriesId", 'number', content.number,
                      'winner', content.winner,
                      'sides', (SELECT jsonb_agg(jsonb_build_object('side', s.side, 'teamId', s."teamId",
                                         'bans', jsonb_path_query_array(s.bans, '$[*].id ? (@ != null)'),
                                         'players', jsonb_path_query_array(s.participants,
                                                                           '$[*].playerId ? (@ != null)'),
                                         'heroes', (
                                         SELECT jsonb_agg(CASE WHEN p.hero->>'id' IS NULL
                                                          THEN jsonb_build_object('name', p.hero->'name')
                                                          ELSE jsonb_build_object('id', p.hero->'id') END)
                                           FROM jsonb_to_recordset(s.participants) AS p(hero jsonb))))
                                  FROM jsonb_to_recordset(content.sides)
                                       AS s(side text, "teamId" text, bans jsonb, participants jsonb))) AS text)
          FROM tournament.game g
         CROSS JOIN LATERAL jsonb_to_record(g.published_snapshot) AS part(content jsonb)
         CROSS JOIN LATERAL jsonb_to_record(part.content)
               AS content("seriesId" text, number integer, winner text, sides jsonb)
         WHERE g.published_at IS NOT NULL AND g.id = ANY(CAST(:ids AS uuid[]))
        """;

    private static final String COMPETITION_VERSIONS = """
        SELECT CAST(id AS text), CAST(published_at AS text) FROM tournament.competition_plan
         WHERE published_at IS NOT NULL
        """;

    /** A game whose draft is under way is no game yet; the publication that ends the draft gives it a new version. */
    private static final String GAME_VERSIONS = """
        SELECT CAST(id AS text), CAST(published_at AS text) FROM tournament.game
         WHERE published_at IS NOT NULL AND published_facts->>'drafting' = 'false'
        """;

    private final EntityManager entities;
    /** Published snapshots keep the fields they were written with, also after a field is dropped from the record. */
    private final ObjectReader competitions;
    private final ObjectReader games;

    public PublishedMatches(EntityManager entities, JsonMapper json) {
        this.entities = entities;
        this.competitions = json.readerFor(ForecastCompetition.class)
                .without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
        this.games = json.readerFor(ForecastGame.class).without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    /** Every published competition with its version, which each publication changes. */
    public Map<UUID, String> competitionVersions() {
        return versions(COMPETITION_VERSIONS);
    }

    /** Every published game whose draft is done with its version, which each publication changes. */
    public Map<UUID, String> gameVersions() {
        return versions(GAME_VERSIONS);
    }

    public List<ForecastCompetition> competitions(Collection<UUID> ids) {
        return read(COMPETITIONS, ids, competitions);
    }

    public List<ForecastGame> games(Collection<UUID> ids) {
        return read(GAMES, ids, games);
    }

    private Map<UUID, String> versions(String query) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entities.createNativeQuery(query).getResultList();
        var versions = HashMap.<UUID, String>newHashMap(rows.size());
        rows.forEach(row -> versions.put(UUID.fromString(row[0].toString()), row[1].toString()));

        return versions;
    }

    private <T> List<T> read(String query, Collection<UUID> ids, ObjectReader reader) {
        var array = ids.stream().map(UUID::toString).collect(Collectors.joining(",", "{", "}"));
        @SuppressWarnings("unchecked")
        List<Object> rows = entities.createNativeQuery(query).setParameter("ids", array).getResultList();

        return rows.stream().map(row -> reader.<T>readValue(row.toString())).toList();
    }
}
