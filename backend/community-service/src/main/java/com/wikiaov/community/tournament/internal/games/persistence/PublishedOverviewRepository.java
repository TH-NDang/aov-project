package com.wikiaov.community.tournament.internal.games.persistence;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/**
 * Counts the published games; one whose draft is under way waits until every hero is picked. Native: groups with window
 * functions by the facts the database keeps beside each snapshot (V055), so a list opens only the snapshots of the rows
 * it shows, not those of every published game.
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
         WHERE g.published_at IS NOT NULL AND g.published_facts->>'drafting' = 'false'
        """;

    String OF_TOURNAMENT = """
           AND (CAST(:tournamentId AS text) IS NULL OR g.published_facts->>'tournamentId' = CAST(:tournamentId AS text))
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
            SELECT g.id, g.published_at, g.published_facts->>'tournamentId' AS group_id
        """ + PUBLISHED + "), " + LATEST_OF_EACH + """
        SELECT CAST(page.group_id AS uuid) AS id, CAST(g.published_snapshot->'tournament' AS text) AS "contentJson",
               page.game_count AS "gameCount", page.total AS "total"
          FROM page JOIN tournament.game g ON g.id = page.id
         ORDER BY page.published_at DESC, page.group_id
        """, nativeQuery = true)
    List<SummaryRow> tournaments(int size, long start);

    @Query(value = "SELECT COUNT(DISTINCT g.published_facts->>'tournamentId') " + PUBLISHED, nativeQuery = true)
    long countTournaments();

    /** The published matches of a tournament, or of all of them when it is null. */
    @Query(value = """
        WITH observation AS (
            SELECT g.id, g.published_at, g.published_facts->>'seriesId' AS group_id
        """ + PUBLISHED + OF_TOURNAMENT + "), " + LATEST_OF_EACH + """
        SELECT CAST(page.group_id AS uuid) AS id, CAST(g.published_snapshot->'series' AS text) AS "contentJson",
               page.game_count AS "gameCount", page.total AS "total"
          FROM page JOIN tournament.game g ON g.id = page.id
         ORDER BY page.published_at DESC, page.group_id
        """, nativeQuery = true)
    List<SummaryRow> series(@Nullable String tournamentId, int size, long start);

    @Query(value = "SELECT COUNT(DISTINCT g.published_facts->>'seriesId') " + PUBLISHED
            + OF_TOURNAMENT, nativeQuery = true)
    long countSeries(@Nullable String tournamentId);
}
