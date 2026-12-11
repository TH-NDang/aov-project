package com.wikiaov.community.tournament.internal.games.persistence;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface GameRepository extends JpaRepository<GameRecord, UUID> {
    /**
     * A null id leaves its filter out. A game has a hero when a participant picked it; a ban does not count. A game whose
     * draft is under way is read only with its match. The match column skips the games of other matches before their
     * snapshots are opened, since a match being played is read every few seconds.
     */
    String PUBLIC = """
        from tournament.game where published_at is not null
          and (cast(:seriesId as text) is not null or (published_snapshot->>'drafting') is distinct from 'true')
          and (cast(:tournamentId as text) is null
               or published_snapshot->'series'->>'tournamentId'=cast(:tournamentId as text))
          and (cast(:seriesId as text) is null
               or series_id=cast(:seriesId as uuid)
                  and published_snapshot->'content'->>'seriesId'=cast(:seriesId as text))
          and (cast(:heroId as text) is null
               or jsonb_path_exists(published_snapshot,'$.content.sides[*].participants[*].hero ? (@.id == $id)',
                                    jsonb_build_object('id',cast(:heroId as text))))
        """;

    /** The games of the latest match first, its last game before the others; a match without a day comes last. */
    String LATEST_FIRST = """
        order by published_snapshot->'series'->>'scheduledAt' desc nulls last,
                 cast(published_snapshot->'content'->>'number' as integer) desc, published_at desc, id
        """;

    /** Native: filters and orders by parts of the jsonb published snapshot. The page must carry no sort of its own. */
    @Query(value = "select * " + PUBLIC
            + LATEST_FIRST, countQuery = "select count(*) " + PUBLIC, nativeQuery = true)
    Page<GameRecord> findPublic(@Nullable String tournamentId, @Nullable String seriesId, @Nullable String heroId,
            Pageable page);

    Page<GameRecord> findBySeriesId(UUID seriesId, Pageable page);

    Page<GameRecord> findByPublishedAtIsNotNull(Pageable page);

    @Query("""
        SELECT game FROM GameRecord game WHERE (:seriesId IS NULL OR game.seriesId=:seriesId)
          AND (:tournamentId IS NULL OR game.seriesId IN
                (SELECT series.id FROM SeriesRecord series WHERE series.tournamentId=:tournamentId))
          AND (:state='ALL' OR (:state='ACTIVE' AND game.deletedAt IS NULL) OR (:state='DELETED' AND game.deletedAt IS NOT NULL))
        """)
    Page<GameRecord> search(UUID seriesId, UUID tournamentId, String state, Pageable page);

    /**
     * The role last recorded for each item of the wiki in the builds of games that are not deleted, the builds of the
     * hero first: [item id, role]. A step of the first lists has no role; its place says it.
     */
    @Query(value = """
        SELECT DISTINCT ON (step->'item'->>'id') step->'item'->>'id',
               coalesce(step->>'role', CASE step->>'place' WHEN 'SITUATIONAL' THEN 'PROTECTIVE' ELSE 'CORE' END)
          FROM tournament.game game
         CROSS JOIN LATERAL jsonb_array_elements(coalesce(game.content->'sides', '[]')) AS side
         CROSS JOIN LATERAL jsonb_array_elements(coalesce(side->'participants', '[]')) AS seat
         CROSS JOIN LATERAL jsonb_array_elements(coalesce(seat->'build', '[]')) AS step
         WHERE game.deleted_at IS NULL AND step->'item'->>'id' IS NOT NULL
         ORDER BY step->'item'->>'id', (seat->'hero'->>'id' = cast(:heroId as text)) DESC NULLS LAST,
                  game.updated_at DESC
        """, nativeQuery = true)
    List<Object[]> buildRoles(String heroId);

    /**
     * How much of each tournament's games is recorded, so a list of tournaments never loads a game. A game counts for a
     * part once the part is whole, by the bounds of the recording screen. A game was changed after its publication when
     * it was written more than two seconds later, since publishing writes it too. A match misses the games its score
     * tells of that nobody recorded. Native: reads the parts of the jsonb content.
     */
    @Query(nativeQuery = true, value = """
        WITH game AS (
            SELECT g.series_id, g.published_at,
                   g.published_at IS NOT NULL AND g.updated_at > g.published_at + interval '2 seconds' AS changed,
                   g.content->>'winner' IS NOT NULL AND g.content->>'durationSeconds' IS NOT NULL AS result,
                   g.content->>'mvpPlayerId' IS NOT NULL AS mvp,
                   seat.heroes >= 10 AND ban.bans >= 8 AS picks, seat.players >= 10 AS players,
                   seat.spells >= 10 AS spells, seat.enchantments >= 10 AS enchantments,
                   seat.arcana >= 10 AS arcana, seat.items >= 10 AS items
              FROM tournament.game g
             CROSS JOIN LATERAL (
                   SELECT count(*) FILTER (WHERE seat->'hero'->>'id' IS NOT NULL
                                              OR seat->'hero'->>'name' ~ '\\S') AS heroes,
                          count(seat->>'playerId') AS players,
                          count(*) FILTER (WHERE seat->'spell'->>'id' IS NOT NULL
                                              OR seat->'spell'->>'name' ~ '\\S') AS spells,
                          count(*) FILTER (WHERE seat->'enchantments'->>'status' <> 'UNKNOWN') AS enchantments,
                          count(*) FILTER (WHERE seat->'arcana'->>'status' <> 'UNKNOWN') AS arcana,
                          count(*) FILTER (WHERE seat->'build'->0 IS NOT NULL
                                              OR seat->'equipmentSnapshots'->0 IS NOT NULL) AS items
                     FROM jsonb_array_elements(coalesce(g.content->'sides', '[]')) AS side,
                          jsonb_array_elements(coalesce(side->'participants', '[]')) AS seat) AS seat
             CROSS JOIN LATERAL (
                   SELECT count(*) AS bans
                     FROM jsonb_array_elements(coalesce(g.content->'sides', '[]')) AS side,
                          jsonb_array_elements(coalesce(side->'bans', '[]')) AS ban
                    WHERE ban->>'id' IS NOT NULL OR ban->>'name' ~ '\\S') AS ban
             WHERE g.deleted_at IS NULL),
        match AS (
            SELECT s.id, s.tournament_id,
                   CASE WHEN score.games IS NULL THEN 0
                        ELSE least(score.games, CAST(s.content->>'bestOf' AS integer)) END AS told
              FROM tournament.series s
             CROSS JOIN LATERAL (
                   SELECT CAST(s.content->'result'->>'scoreA' AS integer)
                            + CAST(s.content->'result'->>'scoreB' AS integer) AS games) AS score
             WHERE s.deleted_at IS NULL AND s.tournament_id IS NOT NULL),
        counted AS (
            SELECT match.tournament_id, match.told,
                   count(game.series_id) AS games,
                   count(game.published_at) AS published,
                   count(*) FILTER (WHERE game.changed) AS changed,
                   count(*) FILTER (WHERE game.result) AS result,
                   count(*) FILTER (WHERE game.picks) AS picks,
                   count(*) FILTER (WHERE game.players) AS players,
                   count(*) FILTER (WHERE game.mvp) AS mvp,
                   count(*) FILTER (WHERE game.spells) AS spells,
                   count(*) FILTER (WHERE game.enchantments) AS enchantments,
                   count(*) FILTER (WHERE game.arcana) AS arcana,
                   count(*) FILTER (WHERE game.items) AS items
              FROM match LEFT JOIN game ON game.series_id = match.id
             GROUP BY match.id, match.tournament_id, match.told)
        SELECT tournament_id AS tournamentId,
               CAST(sum(games) AS bigint) AS games,
               CAST(sum(greatest(told - games, 0)) AS bigint) AS missing,
               CAST(sum(published) AS bigint) AS published,
               CAST(sum(changed) AS bigint) AS changed,
               CAST(sum(result) AS bigint) AS result,
               CAST(sum(picks) AS bigint) AS picks,
               CAST(sum(players) AS bigint) AS players,
               CAST(sum(mvp) AS bigint) AS mvp,
               CAST(sum(spells) AS bigint) AS spells,
               CAST(sum(enchantments) AS bigint) AS enchantments,
               CAST(sum(arcana) AS bigint) AS arcana,
               CAST(sum(items) AS bigint) AS items
          FROM counted
         GROUP BY tournament_id
        """)
    List<TournamentRecordingRow> recording();

    interface TournamentRecordingRow {
        UUID getTournamentId();

        long getGames();

        long getMissing();

        long getPublished();

        long getChanged();

        long getResult();

        long getPicks();

        long getPlayers();

        long getMvp();

        long getSpells();

        long getEnchantments();

        long getArcana();

        long getItems();
    }
}
