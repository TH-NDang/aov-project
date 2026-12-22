package com.wikiaov.community.tournament.internal.games.persistence;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/**
 * Counts the published games; one whose draft is under way waits until every hero is picked. Native: groups by parts of
 * the jsonb snapshots with window functions. A snapshot is large and {@code jsonb_to_record} unpacks it once for all
 * its parts, where one {@code ->} per part would unpack it again every time; so each list also counts its own total,
 * and reads the content it shows only for the rows of its page.
 */
public interface PublishedOverviewRepository extends Repository<GameRecord, UUID> {
    interface SummaryRow {
        UUID getId();

        String getContentJson();

        long getGameCount();

        /** How many rows the list has over all its pages. */
        long getTotal();
    }

    String PUBLISHED = """
          FROM tournament.game g
         CROSS JOIN LATERAL jsonb_to_record(g.published_snapshot)
               AS part(content jsonb, series jsonb, drafting boolean)
         WHERE g.published_at IS NOT NULL AND g.published_snapshot IS NOT NULL AND part.drafting IS NOT TRUE
        """;

    String OF_TOURNAMENT = """
           AND (CAST(:tournamentId AS text) IS NULL OR part.series->>'tournamentId' = CAST(:tournamentId AS text))
        """;

    /** The game published last of each group stands for it; the group whose game was published last comes first. */
    String LATEST_OF_EACH = """
        latest AS (
            SELECT id, published_at, group_id,
                   COUNT(*) OVER (PARTITION BY group_id) AS game_count,
                   ROW_NUMBER() OVER (PARTITION BY group_id ORDER BY published_at DESC, id DESC) AS position
              FROM observation),
        page AS (
            SELECT id, published_at, group_id, game_count, COUNT(*) OVER () AS total
              FROM latest
             WHERE position = 1
             ORDER BY published_at DESC, group_id
             LIMIT :size OFFSET :start)
        """;

    /** The published tournaments, the one with the game published last first. */
    @Query(value = """
        WITH observation AS (
            SELECT g.id, g.published_at, part.series->>'tournamentId' AS group_id
        """ + PUBLISHED + "), " + LATEST_OF_EACH + """
        SELECT CAST(page.group_id AS uuid) AS id, CAST(g.published_snapshot->'tournament' AS text) AS "contentJson",
               page.game_count AS "gameCount", page.total AS "total"
          FROM page JOIN tournament.game g ON g.id = page.id
         ORDER BY page.published_at DESC, page.group_id
        """, nativeQuery = true)
    List<SummaryRow> tournaments(int size, long start);

    @Query(value = "SELECT COUNT(DISTINCT part.series->>'tournamentId') " + PUBLISHED, nativeQuery = true)
    long countTournaments();

    /** The published matches of a tournament, or of all of them when it is null. */
    @Query(value = """
        WITH observation AS (
            SELECT g.id, g.published_at, part.content->>'seriesId' AS group_id
        """ + PUBLISHED + OF_TOURNAMENT + "), " + LATEST_OF_EACH + """
        SELECT CAST(page.group_id AS uuid) AS id, CAST(g.published_snapshot->'series' AS text) AS "contentJson",
               page.game_count AS "gameCount", page.total AS "total"
          FROM page JOIN tournament.game g ON g.id = page.id
         ORDER BY page.published_at DESC, page.group_id
        """, nativeQuery = true)
    List<SummaryRow> series(@Nullable String tournamentId, int size, long start);

    @Query(value = "SELECT COUNT(DISTINCT part.content->>'seriesId') " + PUBLISHED + OF_TOURNAMENT, nativeQuery = true)
    long countSeries(@Nullable String tournamentId);
}
