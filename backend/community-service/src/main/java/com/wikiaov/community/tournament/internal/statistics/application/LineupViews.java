package com.wikiaov.community.tournament.internal.statistics.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.PlayerStats;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Side;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SideStats;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The public answers about who picked, banned and built what in the games of a competition. */
public final class LineupViews {
    private LineupViews() {
    }

    /**
     * Every published game of a competition in short. Games name heroes and players by their place in the two lists, so
     * one answer holds a whole season.
     */
    public record Lineups(
            List<LineupHero> heroes,
            List<LineupPlayer> players,
            List<LineupGame> games
    ) {
    }

    /** A hero without an id was recorded by its name only. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LineupHero(
            @Nullable UUID id,
            @Nullable String code,
            String name,
            @Nullable String iconUrl
    ) {
    }

    /** {@code name} is the nickname in the newest game that knew one: a roster does not name everybody who played. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LineupPlayer(
            UUID id,
            @Nullable String name
    ) {
    }

    /** {@code seconds} is left out while the length is not known, {@code mvp} while the game names none. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LineupGame(
            UUID id,
            UUID seriesId,
            @Nullable Integer number,
            @Nullable Side winner,
            @Nullable Integer seconds,
            @Nullable Integer mvp,
            @Nullable LineupTeam blue,
            @Nullable LineupTeam red
    ) {
    }

    /**
     * Picks come by lane, those without one last; bans by their turn, those without one in the order recorded. A game
     * whose two sides list no ban is one whose bans nobody wrote down. {@code stats} are the team's numbers at the end,
     * where a stats screen was read.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LineupTeam(
            @Nullable UUID teamId,
            List<LineupPick> picks,
            List<LineupBan> bans,
            @Nullable TeamStats stats
    ) {
        public LineupTeam(@Nullable UUID teamId, List<LineupPick> picks, List<LineupBan> bans) {
            this(teamId, picks, bans, null);
        }
    }

    /**
     * {@code turn} is the place of the pick among all turns of the draft, where the order was recorded; {@code stats}
     * the player's numbers at the end, where a stats screen was read.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LineupPick(
            int hero,
            @Nullable Lane lane,
            @Nullable Integer player,
            @Nullable Integer turn,
            @Nullable PickStats stats
    ) {
        public LineupPick(int hero, @Nullable Lane lane, @Nullable Integer player, @Nullable Integer turn) {
            this(hero, lane, player, turn, null);
        }
    }

    /**
     * A player's numbers when the game ended, as the broadcast showed them (ADR-061): gold and damage are its rounded
     * figures. A number nobody read is left out, and so is the whole while none was read.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PickStats(
            @Nullable Integer kills,
            @Nullable Integer deaths,
            @Nullable Integer assists,
            @Nullable Integer gold,
            @Nullable Integer damageDealt,
            @Nullable Integer damageTaken
    ) {
        private static final PickStats NONE = new PickStats(null, null, null, null, null, null);

        static @Nullable PickStats of(@Nullable PlayerStats stats) {
            if (stats == null) {
                return null;
            }
            var read = new PickStats(stats.kills(), stats.deaths(), stats.assists(), stats.gold(), stats.damageDealt(),
                    stats.damageTaken());

            return read.equals(NONE) ? null : read;
        }
    }

    /** A team's numbers when the game ended (ADR-061); a number nobody read is left out, the whole while none was. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record TeamStats(
            @Nullable Integer kills,
            @Nullable Integer deaths,
            @Nullable Integer assists,
            @Nullable Integer gold,
            @Nullable Integer towers,
            @Nullable Integer dragons,
            @Nullable Integer slayers,
            @Nullable Integer bosses
    ) {
        private static final TeamStats NONE = new TeamStats(null, null, null, null, null, null, null, null);

        static @Nullable TeamStats of(@Nullable SideStats stats) {
            if (stats == null) {
                return null;
            }
            var read = new TeamStats(stats.kills(), stats.deaths(), stats.assists(), stats.gold(), stats.towers(),
                    stats.dragons(), stats.slayers(), stats.bosses());

            return read.equals(NONE) ? null : read;
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LineupBan(
            int hero,
            @Nullable Integer turn
    ) {
    }

    /**
     * What a hero was played with in a competition. Builds name their parts by their place in the lists; a pick whose
     * source showed none of it has no build.
     */
    public record HeroBuilds(
            List<BuildPart> spells,
            List<BuildPart> enchantments,
            List<BuildPart> items,
            List<Build> builds
    ) {
        public static final HeroBuilds NONE = new HeroBuilds(List.of(), List.of(), List.of(), List.of());
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record BuildPart(
            @Nullable UUID id,
            String name,
            @Nullable String iconUrl,
            @Nullable Integer tier
    ) {
    }

    /**
     * {@code enchantment} is the main one. {@code items} are those built for the build itself and {@code protective}
     * those built for protection, each held to the end or sold, but none that went into another; {@code sold} are the
     * ones of either kind sold before the end. A build nobody wrote down has the inventory the game ended with as its
     * items.
     */
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    public record Build(
            UUID gameId,
            @Nullable Integer spell,
            @Nullable Integer enchantment,
            @JsonInclude List<Integer> items,
            List<Integer> protective,
            List<Integer> sold
    ) {
    }
}
