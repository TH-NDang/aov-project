package com.wikiaov.community.tournament.internal.statistics.persistence;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.statistics.domain.LaneScore;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * The kills, deaths and assists of every player, added up over the published games of published competitions that know
 * all three. Native SQL because it takes them out of the jsonb snapshots, each of which it unpacks once.
 */
@Repository
public class PublishedScores {
    private static final String SCORES = """
        SELECT CAST(p."playerId" AS text), p.lane, count(*), sum(n.kills), sum(n.deaths), sum(n.assists)
          FROM tournament.game g
         CROSS JOIN LATERAL jsonb_to_record(g.published_snapshot)
               AS part(content jsonb, series jsonb, drafting boolean)
          JOIN tournament.competition_plan c
            ON c.published_at IS NOT NULL AND CAST(c.id AS text) = part.series->>'tournamentId'
         CROSS JOIN LATERAL jsonb_to_record(part.content) AS content(sides jsonb)
         CROSS JOIN LATERAL jsonb_to_recordset(content.sides) AS s(participants jsonb)
         CROSS JOIN LATERAL jsonb_to_recordset(s.participants) AS p("playerId" text, lane text, stats jsonb)
         CROSS JOIN LATERAL jsonb_to_record(p.stats) AS n(kills integer, deaths integer, assists integer)
         WHERE g.published_at IS NOT NULL AND part.drafting IS NOT TRUE
           AND p."playerId" IS NOT NULL AND p.lane IS NOT NULL
           AND n.kills IS NOT NULL AND n.deaths IS NOT NULL AND n.assists IS NOT NULL
         GROUP BY p."playerId", p.lane
        """;

    private final EntityManager entities;

    public PublishedScores(EntityManager entities) {
        this.entities = entities;
    }

    public List<LaneScore> all() {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entities.createNativeQuery(SCORES).getResultList();

        return rows.stream().map(row -> new LaneScore(UUID.fromString(row[0].toString()),
                Lane.valueOf(row[1].toString()), count(row[2]), count(row[3]), count(row[4]), count(row[5]))).toList();
    }

    private static int count(Object value) {
        return ((Number) value).intValue();
    }
}
