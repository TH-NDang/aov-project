package com.wikiaov.community.tournament.internal.statistics.domain;

import com.wikiaov.community.tournament.internal.domain.BuildPath;
import com.wikiaov.community.tournament.internal.domain.BuildPath.Fate;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.BuildRole;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.BuildStep;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.DraftTurn;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.PlayerStats;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Side;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SideStats;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceCorrection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.SourceFault;
import com.wikiaov.community.tournament.internal.games.domain.SourceCorrections;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * A published game cut down to what the statistics of its competition read: who picked and banned what and how it
 * ended. {@code players} are the nicknames and {@code catalog} the part of the catalog published with it;
 * {@code sourceCorrections} are the points on which its source is wrong (ADR-063). A pick or a ban nobody could verify
 * stands here without its hero, so nothing counts it; the player of such a pick still played the game.
 * {@code competitionId} and {@code competitionName} are those of the competition its snapshot names, and
 * {@code playedAt} is when its match was scheduled.
 */
public record PublishedLineup(
        UUID id,
        Instant publishedAt,
        @Nullable Instant playedAt,
        @Nullable UUID competitionId,
        @Nullable String competitionName,
        UUID seriesId,
        @Nullable Integer number,
        @Nullable Side winner,
        @Nullable Integer durationSeconds,
        @Nullable UUID mvpPlayerId,
        List<LineupSide> sides,
        List<DraftTurn> turns,
        Map<UUID, @Nullable String> players,
        Catalog catalog,
        List<SourceCorrection> sourceCorrections
) {
    /** An inventory shown this close to the end of a game is the one it ended with. */
    private static final int END_SECONDS = 60;

    public PublishedLineup {
        // Zero seconds is a length nobody filled in, not a game that ended at once.
        durationSeconds = durationSeconds == null || durationSeconds <= 0 ? null : durationSeconds;
        sourceCorrections = sourceCorrections == null ? List.of() : sourceCorrections;
        sides = sides == null ? List.of() : settled(sides, sourceCorrections);
        turns = turns == null ? List.of() : turns;
        players = players == null ? Map.of() : players;
        catalog = catalog == null ? Catalog.EMPTY : catalog;
    }

    public PublishedLineup(UUID id, Instant publishedAt, UUID seriesId, @Nullable Integer number,
            @Nullable Side winner, @Nullable Integer durationSeconds, @Nullable UUID mvpPlayerId,
            List<LineupSide> sides, List<DraftTurn> turns, Map<UUID, @Nullable String> players, Catalog catalog) {
        this(id, publishedAt, null, null, null, seriesId, number, winner, durationSeconds, mvpPlayerId, sides, turns,
                players, catalog, List.of());
    }

    private static List<LineupSide> settled(List<LineupSide> sides, List<SourceCorrection> corrections) {
        if (corrections.stream().noneMatch(point -> point.unsettled() != null)) {
            return sides;
        }
        return sides.stream().map(side -> new LineupSide(side.side(), side.teamId(),
                side.bans().stream()
                        .filter(ban -> !SourceCorrections.unsettled(corrections, SourceFault.BAN, side.teamId(), ban))
                        .toList(),
                side.seats().stream().map(
                        seat -> SourceCorrections.unsettled(corrections, SourceFault.PICK, side.teamId(), seat.hero())
                                ? seat.withoutHero()
                                : seat)
                        .toList(),
                side.stats())).toList();
    }

    /** Whether the source showed who was banned; a game without a single ban is one whose bans nobody wrote down. */
    public boolean showsBans() {
        return sides.stream().flatMap(side -> side.bans().stream())
                .anyMatch(ban -> ban != null && ban.present());
    }

    /**
     * The items a seat built for the build itself, held to the end or sold, without those that went into another. A
     * build nobody wrote down is the inventory the game ended with; one shown earlier says nothing about the end.
     */
    public List<Selection> core(Seat seat) {
        if (!seat.build().isEmpty()) {
            return built(seat, BuildRole.CORE);
        }
        if (!shownAtTheEnd(seat.inventory())) {
            return List.of();
        }
        return seat.inventory().slots().stream().filter(SeatSlot::known).map(SeatSlot::item).toList();
    }

    /** The items a seat built for protection, held to the end or sold. */
    public List<Selection> protective(Seat seat) {
        return built(seat, BuildRole.PROTECTIVE);
    }

    /** The items a seat built and sold before the end, for another or for something nobody recorded. */
    public List<Selection> sold(Seat seat) {
        var fates = BuildPath.fates(seat.build());
        return IntStream.range(0, fates.size()).filter(index -> fates.get(index) == Fate.SOLD)
                .mapToObj(index -> seat.build().get(index).item()).toList();
    }

    private static List<Selection> built(Seat seat, BuildRole role) {
        var fates = BuildPath.fates(seat.build());
        return IntStream.range(0, fates.size())
                .filter(index -> fates.get(index) != Fate.UPGRADED && seat.build().get(index).role() == role)
                .mapToObj(index -> seat.build().get(index).item()).toList();
    }

    private boolean shownAtTheEnd(@Nullable SeatInventory inventory) {
        return inventory != null && inventory.atSeconds() != null && durationSeconds != null
                && inventory.atSeconds() >= durationSeconds - END_SECONDS;
    }

    /** What the game knew of the heroes and the equipment it names, as it was when it was published. */
    public record Catalog(
            List<Known> heroes,
            List<Known> spells,
            List<Known> enchantments,
            List<Known> items
    ) {
        public static final Catalog EMPTY = new Catalog(List.of(), List.of(), List.of(), List.of());

        public Catalog {
            heroes = heroes == null ? List.of() : heroes;
            spells = spells == null ? List.of() : spells;
            enchantments = enchantments == null ? List.of() : enchantments;
            items = items == null ? List.of() : items;
        }
    }

    /** {@code tier} is that of an item or an enchantment. */
    public record Known(
            UUID id,
            @Nullable String code,
            @Nullable String name,
            @Nullable String iconUrl,
            @Nullable Integer tier
    ) {
        /** The entry of a catalog that a selection names by its id. */
        public static Optional<Known> of(List<Known> catalog, Selection selection) {
            return catalog.stream().filter(known -> selection.id() != null && selection.id().equals(known.id()))
                    .findFirst();
        }

        /**
         * The name a game shows for a selection: the one of its catalog, otherwise the one recorded. Empty when the
         * game knows it by its id alone.
         */
        public static String nameOf(List<Known> catalog, Selection selection) {
            return Stream.concat(of(catalog, selection).map(Known::name).stream(), Stream.ofNullable(selection.name()))
                    .filter(Objects::nonNull).map(String::strip).filter(name -> !name.isEmpty()).findFirst().orElse("");
        }
    }

    /**
     * A selection may be missing or empty: a ban that was not used or not seen. {@code stats} are the team's numbers at
     * the end, when a stats screen was read (ADR-061).
     */
    public record LineupSide(
            Side side,
            @Nullable UUID teamId,
            List<@Nullable Selection> bans,
            List<Seat> seats,
            @Nullable SideStats stats
    ) {
        public LineupSide {
            bans = bans == null ? List.of() : bans;
            seats = seats == null ? List.of() : seats;
        }

        public LineupSide(Side side, @Nullable UUID teamId, List<@Nullable Selection> bans, List<Seat> seats) {
            this(side, teamId, bans, seats, null);
        }
    }

    /**
     * {@code inventory} is the last one the source showed; {@code stats} are the player's numbers at the end, when a
     * stats screen was read (ADR-061).
     */
    public record Seat(
            @Nullable Selection hero,
            @Nullable Lane lane,
            @Nullable UUID playerId,
            @Nullable Selection spell,
            List<SeatEnchantment> enchantments,
            @Nullable SeatInventory inventory,
            List<BuildStep> build,
            @Nullable PlayerStats stats
    ) {
        public Seat {
            enchantments = enchantments == null ? List.of() : enchantments;
            build = build == null ? List.of() : BuildPath.current(build);
        }

        public Seat(@Nullable Selection hero, @Nullable Lane lane, @Nullable UUID playerId, @Nullable Selection spell,
                List<SeatEnchantment> enchantments, @Nullable SeatInventory inventory, List<BuildStep> build) {
            this(hero, lane, playerId, spell, enchantments, inventory, build, null);
        }

        private Seat withoutHero() {
            return new Seat(null, lane, playerId, spell, enchantments, inventory, build, stats);
        }
    }

    public record SeatInventory(
            @Nullable Integer atSeconds,
            List<SeatSlot> slots
    ) {
        public SeatInventory {
            slots = slots == null ? List.of() : slots;
        }
    }

    public record SeatEnchantment(
            @Nullable Selection selection,
            boolean primary,
            @Nullable Integer tier
    ) {
    }

    public record SeatSlot(
            @Nullable Selection item,
            boolean known
    ) {
    }

}
