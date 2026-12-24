package com.wikiaov.community.tournament.internal.tiers.persistence;

import com.wikiaov.community.tournament.internal.tiers.domain.RatedEvent;
import com.wikiaov.community.tournament.internal.tiers.domain.RecordedGames;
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
 * What every published tournament brings to its tier. Native SQL because it cuts the parts it needs out of the jsonb
 * snapshots, each of which it unpacks once, and reads the generated counts of the games (V053) instead of their content.
 */
@Repository
public class PublishedEvents {
    private static final String EVENTS = """
        SELECT CAST(jsonb_build_object(
                   'id', p.id, 'parentId', t.parent_id, 'circuitPageId', part.plan -> 'circuitPageId',
                   'type', part.tournament -> 'competitionType', 'status', part.tournament -> 'status',
                   'year', part.tournament -> 'year', 'startsOn', part.tournament -> 'startsOn',
                   'endsOn', part.tournament -> 'endsOn', 'entrants', part.plan -> 'entrants',
                   'stages', part.plan -> 'stages', 'prizePool', part.plan -> 'prizePool',
                   'currency', part.plan -> 'currency', 'prizes', part.plan -> 'prizes',
                   'teams', part.teams, 'resolved', part.resolved, 'series', part.series) AS text)
          FROM tournament.competition_plan p
          JOIN tournament.tournament t ON t.id = p.id
         CROSS JOIN LATERAL jsonb_to_record(p.published_snapshot)
               AS part(tournament jsonb, plan jsonb, teams jsonb, resolved jsonb, series jsonb)
         WHERE p.published_at IS NOT NULL AND t.deleted_at IS NULL
        """;

    private static final String BANS = """
        SELECT CAST(s.tournament_id AS text), greatest(g.recorded_seats[2], g.recorded_seats[3]) AS bans, count(*)
          FROM tournament.game g
          JOIN tournament.series s ON s.id = g.series_id
         WHERE g.published_at IS NOT NULL AND greatest(g.recorded_seats[2], g.recorded_seats[3]) > 0
         GROUP BY 1, 2
        """;

    /** Opens the content of the games of these matches only, since most games are watched in the match's video. */
    private static final String GAME_VIDEOS = """
        SELECT CAST(g.series_id AS text), g.content ->> 'sourceUrl'
          FROM tournament.game g
         WHERE g.published_at IS NOT NULL AND g.recorded_seats[12] = 1
           AND g.series_id IN (SELECT CAST(id AS uuid) FROM unnest(string_to_array(:matches, ',')) AS id)
        """;

    /** Changes when a tournament or a game is published or withdrawn. */
    private static final String REVISION = """
        SELECT concat((SELECT concat(count(*), '@', max(published_at)) FROM tournament.competition_plan
                        WHERE published_at IS NOT NULL), '|',
                      (SELECT concat(count(*), '@', max(published_at)) FROM tournament.game
                        WHERE published_at IS NOT NULL), '|',
                      (SELECT concat(count(parent_id), '@', count(*)) FROM tournament.tournament
                        WHERE deleted_at IS NULL))
        """;

    private final EntityManager entities;
    /** Published snapshots keep the fields they were written with, also after a field is dropped from the record. */
    private final ObjectReader events;

    public PublishedEvents(EntityManager entities, JsonMapper json) {
        this.entities = entities;
        this.events = json.readerFor(RatedEvent.class).without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    public List<RatedEvent> all() {
        @SuppressWarnings("unchecked")
        List<Object> rows = entities.createNativeQuery(EVENTS).getResultList();

        return rows.stream().map(row -> events.<RatedEvent>readValue(row.toString())).toList();
    }

    /** The links of the games of these matches that have one, by match. */
    public Map<UUID, List<String>> gameVideos(Collection<UUID> matches) {
        if (matches.isEmpty()) {
            return Map.of();
        }

        @SuppressWarnings("unchecked")
        List<Object[]> rows = entities.createNativeQuery(GAME_VIDEOS)
                .setParameter("matches", matches.stream().map(UUID::toString).collect(Collectors.joining(",")))
                .getResultList();

        return rows.stream().collect(Collectors.groupingBy(row -> UUID.fromString(row[0].toString()),
                Collectors.mapping(row -> row[1].toString(), Collectors.toList())));
    }

    /** How many games of a tournament had how many bans a side, see {@link RecordedGames}. */
    public Map<UUID, Map<Integer, Integer>> bans() {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entities.createNativeQuery(BANS).getResultList();

        var bans = new HashMap<UUID, Map<Integer, Integer>>();
        rows.forEach(row -> bans.computeIfAbsent(UUID.fromString(row[0].toString()), id -> new HashMap<>())
                .put(((Number) row[1]).intValue(), ((Number) row[2]).intValue()));
        return bans;
    }

    public String revision() {
        return entities.createNativeQuery(REVISION).getSingleResult().toString();
    }
}
