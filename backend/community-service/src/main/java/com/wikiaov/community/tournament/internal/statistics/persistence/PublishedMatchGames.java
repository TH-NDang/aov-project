package com.wikiaov.community.tournament.internal.statistics.persistence;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceCorrection;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectReader;
import tools.jackson.databind.json.JsonMapper;

/**
 * The published games of a stretch of time with nothing but who played which hero for which team. Native SQL for the
 * reasons {@link PublishedLineups} gives: it takes parts of the jsonb snapshots and is told which to open by the facts
 * kept beside them.
 */
@Repository
public class PublishedMatchGames {
    private static final String GAMES = """
        SELECT CAST(jsonb_build_object('seriesId', content."seriesId", 'number', content.number,
                      'playedAt', part.series->'scheduledAt', 'competitionId', part.series->'tournamentId',
                      'competitionName', part.tournament->'name', 'shownNames', part."shownNames",
                      'sourceCorrections', content."sourceCorrections",
                      'teams', (SELECT jsonb_object_agg(team.key, jsonb_build_object('name', team.value->'name',
                                         'shortName', team.value->'shortName', 'logoUrl', team.value->'logoUrl',
                                         'logoDarkUrl', team.value->'logoDarkUrl', 'aliases', team.value->'aliases'))
                                  FROM jsonb_each(part.teams) AS team),
                      'players', (SELECT jsonb_object_agg(player.key, jsonb_build_object(
                                           'nickname', player.value->'nickname', 'aliases', player.value->'aliases'))
                                    FROM jsonb_each(part.players) AS player),
                      'seats', (SELECT jsonb_agg(jsonb_build_object('teamId', s."teamId", 'playerId', p."playerId",
                                         'hero', p.hero))
                                  FROM jsonb_to_recordset(content.sides) AS s("teamId" text, participants jsonb)
                                 CROSS JOIN LATERAL jsonb_to_recordset(s.participants)
                                       AS p(hero jsonb, "playerId" text))) AS text)
          FROM tournament.game g
         CROSS JOIN LATERAL jsonb_to_record(g.published_snapshot)
               AS part(content jsonb, series jsonb, tournament jsonb, teams jsonb, players jsonb, "shownNames" jsonb)
         CROSS JOIN LATERAL jsonb_to_record(part.content)
               AS content("seriesId" text, number integer, sides jsonb, "sourceCorrections" jsonb)
         WHERE g.published_at IS NOT NULL AND g.published_facts->'drafting' = 'false'
           AND tournament.document_instant(g.published_facts->'scheduledAt') >= CAST(:from AS timestamptz)
           AND tournament.document_instant(g.published_facts->'scheduledAt') < CAST(:until AS timestamptz)
         ORDER BY tournament.document_instant(g.published_facts->'scheduledAt'), g.published_facts->>'seriesId', content.number, g.id
        """;

    private final EntityManager entities;
    private final ObjectReader games;

    public PublishedMatchGames(EntityManager entities, JsonMapper json) {
        this.entities = entities;
        this.games = json.readerFor(MatchGame.class).without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    /** {@code shownNames} are the names players went by in the competition where those are not their nicknames. */
    public record MatchGame(
            @Nullable UUID seriesId,
            @Nullable Integer number,
            Instant playedAt,
            @Nullable UUID competitionId,
            @Nullable String competitionName,
            Map<UUID, String> shownNames,
            Map<UUID, NamedTeam> teams,
            Map<UUID, NamedPlayer> players,
            List<Seat> seats,
            List<SourceCorrection> sourceCorrections
    ) {
        public MatchGame {
            shownNames = shownNames == null ? Map.of() : shownNames;
            teams = teams == null ? Map.of() : teams;
            players = players == null ? Map.of() : players;
            seats = seats == null ? List.of() : seats;
            sourceCorrections = sourceCorrections == null ? List.of() : sourceCorrections;
        }
    }

    public record NamedTeam(
            @Nullable String name,
            @Nullable String shortName,
            @Nullable String logoUrl,
            @Nullable String logoDarkUrl,
            List<String> aliases
    ) {
        public NamedTeam {
            aliases = aliases == null ? List.of() : aliases;
        }
    }

    public record NamedPlayer(
            @Nullable String nickname,
            List<String> aliases
    ) {
        public NamedPlayer {
            aliases = aliases == null ? List.of() : aliases;
        }
    }

    public record Seat(
            @Nullable UUID teamId,
            @Nullable UUID playerId,
            @Nullable Selection hero
    ) {
    }

    /** The published games of matches scheduled in this time, match by match in the order they were played. */
    public List<MatchGame> playedBetween(Instant from, Instant until) {
        @SuppressWarnings("unchecked")
        List<Object> rows = entities.createNativeQuery(GAMES).setParameter("from", from.toString())
                .setParameter("until", until.toString()).getResultList();

        return rows.stream().map(row -> games.<MatchGame>readValue(row.toString())).toList();
    }
}
