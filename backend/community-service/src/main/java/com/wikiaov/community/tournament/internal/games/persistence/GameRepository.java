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
     * How much of each tournament's games is recorded, so a list of tournaments never loads a game. Each part is
     * counted by how much of it a game holds: a game with nine players of ten counts 0.9 for the players, one with a
     * winner and no duration 0.5 for the result. The picks weigh ten heroes and the bans a game should have: four a
     * side from 2019, before that as many as the most any game of the match holds, since older stages banned two, three
     * or four heroes and the 2017 sources hardly record any. Where a tournament's broadcasts are gone, a game without a
     * video of its own is not asked for what only a video shows unless it holds it whole. A tournament is asked for its
     * arcana only once a game of it holds arcana the broadcast showed, since only some broadcasts from 2026 show them
     * (V054). `due` is how many games each part is counted of: the games there are and those only the score of a match
     * tells of, which hold nothing. The database keeps what each game holds beside its content (V053), so the count
     * opens no game's content. The bans each match holds are grouped once, not looked up per match, which scanned every
     * game for each match. A game was changed after its publication when it was written more than two seconds later,
     * since publishing writes it too. Native: reads the generated column and the jsonb content of series and
     * tournaments.
     */
    @Query(nativeQuery = true, value = """
        WITH game AS (
            SELECT g.series_id, g.published_at,
                   g.published_at IS NOT NULL AND g.updated_at > g.published_at + interval '2 seconds' AS changed,
                   g.recorded_seats AS seats
              FROM tournament.game g
             WHERE g.deleted_at IS NULL),
        match AS (
            SELECT s.id, s.tournament_id,
                   CASE WHEN score.games IS NULL THEN 0
                        ELSE least(score.games, CAST(s.content->>'bestOf' AS integer)) END AS told,
                   coalesce(CAST(t.content->>'videosLost' AS boolean), false) AS lost,
                   CASE WHEN coalesce(t.season_year, CAST(extract(year FROM t.starts_on) AS integer), 9999) >= 2019
                        THEN 4
                        ELSE coalesce(held.bans, 0) END AS bans
              FROM tournament.series s
              JOIN tournament.tournament t ON t.id = s.tournament_id
              LEFT JOIN (SELECT series_id, max(greatest(seats[2], seats[3])) AS bans
                           FROM game GROUP BY series_id) AS held ON held.series_id = s.id
             CROSS JOIN LATERAL (
                   SELECT CAST(s.content->'result'->>'scoreA' AS integer)
                            + CAST(s.content->'result'->>'scoreB' AS integer) AS games) AS score
             WHERE s.deleted_at IS NULL),
        part AS (
            SELECT match.id, match.tournament_id, match.told, match.lost, game.series_id, game.published_at,
                   game.changed, match.lost AND game.seats[12] = 0 AS unseen,
                   (game.seats[1] + least(game.seats[2], match.bans) + least(game.seats[3], match.bans))
                       / (10.0 + 2 * match.bans) AS picks,
                   game.seats[4] / 10.0 AS players, game.seats[5] / 10.0 AS spells,
                   game.seats[6] / 10.0 AS enchantments, game.seats[7] / 10.0 AS arcana,
                   game.seats[8] / 10.0 AS items, (game.seats[9] + game.seats[10]) / 2.0 AS result,
                   game.seats[11] * 1.0 AS mvp, game.seats[13] AS arcana_shown
              FROM match LEFT JOIN game ON game.series_id = match.id),
        counted AS (
            SELECT tournament_id, told, lost,
                   count(series_id) AS games,
                   count(published_at) AS published,
                   count(*) FILTER (WHERE changed) AS changed,
                   count(series_id) FILTER (WHERE NOT unseen) AS seen,
                   coalesce(sum(result), 0) AS result,
                   coalesce(sum(mvp), 0) AS mvp,
                   coalesce(sum(CASE WHEN unseen THEN floor(picks) ELSE picks END), 0) AS picks,
                   coalesce(sum(CASE WHEN unseen THEN floor(players) ELSE players END), 0) AS players,
                   coalesce(sum(CASE WHEN unseen THEN floor(spells) ELSE spells END), 0) AS spells,
                   coalesce(sum(CASE WHEN unseen THEN floor(enchantments) ELSE enchantments END), 0) AS enchantments,
                   coalesce(sum(CASE WHEN unseen THEN floor(arcana) ELSE arcana END), 0) AS arcana,
                   coalesce(sum(CASE WHEN unseen THEN floor(items) ELSE items END), 0) AS items,
                   coalesce(sum(floor(picks)) FILTER (WHERE unseen), 0) AS whole_picks,
                   coalesce(sum(floor(players)) FILTER (WHERE unseen), 0) AS whole_players,
                   coalesce(sum(floor(spells)) FILTER (WHERE unseen), 0) AS whole_spells,
                   coalesce(sum(floor(enchantments)) FILTER (WHERE unseen), 0) AS whole_enchantments,
                   coalesce(sum(floor(arcana)) FILTER (WHERE unseen), 0) AS whole_arcana,
                   coalesce(sum(floor(items)) FILTER (WHERE unseen), 0) AS whole_items,
                   coalesce(sum(arcana_shown), 0) AS arcana_shown
              FROM part
             GROUP BY id, tournament_id, told, lost),
        due AS (
            SELECT counted.*, greatest(told - games, 0) AS untold,
                   CASE WHEN lost THEN 0 ELSE greatest(told - games, 0) END AS unseen_untold
              FROM counted)
        SELECT tournament_id AS tournamentId,
               CAST(sum(games) AS bigint) AS games,
               CAST(sum(untold) AS bigint) AS missing,
               CAST(sum(published) AS bigint) AS published,
               CAST(sum(changed) AS bigint) AS changed,
               CAST(sum(result) AS double precision) AS result,
               CAST(sum(picks) AS double precision) AS picks,
               CAST(sum(players) AS double precision) AS players,
               CAST(sum(mvp) AS double precision) AS mvp,
               CAST(sum(spells) AS double precision) AS spells,
               CAST(sum(enchantments) AS double precision) AS enchantments,
               CAST(sum(arcana) AS double precision) AS arcana,
               CAST(sum(items) AS double precision) AS items,
               CAST(sum(games + untold) AS double precision) AS dueResult,
               CAST(sum(seen + whole_picks + unseen_untold) AS double precision) AS duePicks,
               CAST(sum(seen + whole_players + unseen_untold) AS double precision) AS duePlayers,
               CAST(sum(games + untold) AS double precision) AS dueMvp,
               CAST(sum(seen + whole_spells + unseen_untold) AS double precision) AS dueSpells,
               CAST(sum(seen + whole_enchantments + unseen_untold) AS double precision) AS dueEnchantments,
               CAST(CASE WHEN sum(arcana_shown) > 0 THEN sum(seen + whole_arcana + unseen_untold) ELSE 0 END
                    AS double precision) AS dueArcana,
               CAST(sum(seen + whole_items + unseen_untold) AS double precision) AS dueItems
          FROM due
         GROUP BY tournament_id
        """)
    List<TournamentRecordingRow> recording();

    interface TournamentRecordingRow {
        UUID getTournamentId();

        long getGames();

        long getMissing();

        long getPublished();

        long getChanged();

        double getResult();

        double getPicks();

        double getPlayers();

        double getMvp();

        double getSpells();

        double getEnchantments();

        double getArcana();

        double getItems();

        double getDueResult();

        double getDuePicks();

        double getDuePlayers();

        double getDueMvp();

        double getDueSpells();

        double getDueEnchantments();

        double getDueArcana();

        double getDueItems();
    }
}
