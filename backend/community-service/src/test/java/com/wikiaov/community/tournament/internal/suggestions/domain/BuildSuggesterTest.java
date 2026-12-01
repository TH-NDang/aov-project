package com.wikiaov.community.tournament.internal.suggestions.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.suggestions.domain.BuildSuggestion.Basis;
import com.wikiaov.community.tournament.internal.suggestions.domain.BuildSuggestion.Pick;
import com.wikiaov.community.tournament.internal.suggestions.domain.SeatLoadout.Emblem;
import com.wikiaov.community.tournament.internal.suggestions.domain.SeatLoadout.Stone;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class BuildSuggesterTest {
    private static final UUID VALHEIN = UUID.randomUUID(), VIOLET = UUID.randomUUID(), YORN = UUID.randomUUID(),
            TULEN = UUID.randomUUID(), THANE = UUID.randomUUID();
    private static final UUID FLICKER = UUID.randomUUID(), PUNISH = UUID.randomUUID(), HEAL = UUID.randomUUID();
    private static final UUID BOW = UUID.randomUUID(), CLAW = UUID.randomUUID(), STAFF = UUID.randomUUID(),
            DAGGER = UUID.randomUUID(), PART = UUID.randomUUID();
    private static final UUID MAIN_ONE = UUID.randomUUID(), MAIN_TWO = UUID.randomUUID(),
            MAIN_THREE = UUID.randomUUID(), SIDE_ONE = UUID.randomUUID(), SIDE_TWO = UUID.randomUUID();
    private static final UUID RED = UUID.randomUUID(), PURPLE = UUID.randomUUID(), GREEN = UUID.randomUUID(),
            OTHER_RED = UUID.randomUUID(), LOW_RED = UUID.randomUUID();

    private static final Map<UUID, HeroKit> KITS = Map.of(
            VALHEIN, kit(VALHEIN, Set.of("MARKSMAN"), Set.of("DRAGON"), Set.of("HARD_CC")),
            VIOLET, kit(VIOLET, Set.of("MARKSMAN"), Set.of("DRAGON"), Set.of("DASH", "HARD_CC")),
            YORN, kit(YORN, Set.of("MARKSMAN"), Set.of("DRAGON"), Set.of("ARMOR_SHRED")),
            TULEN, kit(TULEN, Set.of("MAGE"), Set.of("MID"), Set.of("DASH")),
            THANE, kit(THANE, Set.of("TANK"), Set.of("SUPPORT"), Set.of("HARD_CC")));

    /** Everything but a component and a stone of a lower tier, which a recording never suggests. */
    private static final SuggestionPool POOL = new SuggestionPool(Set.of(FLICKER, PUNISH, HEAL),
            Set.of(MAIN_ONE, MAIN_TWO, MAIN_THREE, SIDE_ONE, SIDE_TWO), Set.of(RED, PURPLE, GREEN, OTHER_RED),
            Set.of(BOW, CLAW, STAFF, DAGGER));

    private final List<SeatLoadout> seats = new ArrayList<>();
    private int minute;

    @Test
    void theGamesOfTheHeroItselfComeFirstAndThePartsTakenMostOftenLeadThem() {
        played(VALHEIN, Lane.DRAGON, FLICKER, List.of(BOW, CLAW));
        played(VALHEIN, Lane.DRAGON, FLICKER, List.of(CLAW));
        played(VALHEIN, Lane.DRAGON, HEAL, List.of(CLAW, DAGGER));
        played(VIOLET, Lane.DRAGON, HEAL, List.of(STAFF, STAFF, STAFF));

        var suggestion = suggest(VALHEIN, Lane.DRAGON);

        assertThat(suggestion.items().basis()).isEqualTo(Basis.HERO);
        assertThat(suggestion.items().games()).isEqualTo(3);
        assertThat(suggestion.items().heroes()).containsExactly(VALHEIN);
        assertThat(suggestion.items().picks()).extracting(Pick::id).containsExactly(CLAW, DAGGER, BOW);
        assertThat(suggestion.items().picks()).extracting(Pick::games).containsExactly(3, 1, 1);
        assertThat(suggestion.spells().picks()).extracting(Pick::id).containsExactly(FLICKER, HEAL);
        assertThat(suggestion.roles()).containsExactly("MARKSMAN");
    }

    @Test
    void betweenPartsTakenAsOftenTheOneOfTheLatestGameComesFirst() {
        played(VALHEIN, Lane.DRAGON, null, List.of(BOW));
        played(VALHEIN, Lane.DRAGON, null, List.of(DAGGER));

        assertThat(suggest(VALHEIN, Lane.DRAGON).items().picks()).extracting(Pick::id).containsExactly(DAGGER, BOW);
    }

    @Test
    void aPartTheCatalogDoesNotOfferIsLeftOutAndCannotHoldTheHeroToItsOwnGames() {
        played(VALHEIN, Lane.DRAGON, null, List.of(PART));
        played(VIOLET, Lane.DRAGON, null, List.of(BOW));

        var items = suggest(VALHEIN, Lane.DRAGON).items();

        assertThat(items.basis()).isEqualTo(Basis.RELATED);
        assertThat(items.picks()).extracting(Pick::id).containsExactly(BOW);
    }

    @Test
    void aHeroNobodyRecordedBorrowsFromTheHeroesMostLikeItTheClosestCountingMost() {
        played(VIOLET, Lane.DRAGON, FLICKER, List.of(BOW));
        played(YORN, Lane.DRAGON, PUNISH, List.of(CLAW));
        played(YORN, Lane.DRAGON, PUNISH, List.of(CLAW));
        played(TULEN, Lane.MID, HEAL, List.of(STAFF));

        var suggestion = suggest(VALHEIN, Lane.DRAGON);

        assertThat(suggestion.items().basis()).isEqualTo(Basis.RELATED);
        // Violet shares a trait with Valhein, Yorn none: one game of Violet weighs less than two of Yorn.
        assertThat(suggestion.items().heroes()).containsExactly(VIOLET, YORN);
        assertThat(suggestion.items().picks()).extracting(Pick::id).containsExactly(CLAW, BOW);
        assertThat(suggestion.items().games()).isEqualTo(3);
        assertThat(suggestion.spells().picks()).extracting(Pick::id).doesNotContain(HEAL);
    }

    @Test
    void withoutARelatedHeroTheHeroesOfItsClassOrLaneAreRead() {
        var tank = kit(THANE, Set.of("TANK"), Set.of("SUPPORT"), Set.of("HARD_CC"));
        var warden = UUID.randomUUID();
        var kits = Map.of(THANE, tank, warden,
                kit(warden, Set.of("TANK", "WARRIOR"), Set.of("TOP"), Set.of("SHIELD", "DASH", "SILENCE")),
                TULEN, KITS.get(TULEN));
        played(warden, Lane.TOP, null, List.of(BOW));
        played(TULEN, Lane.SUPPORT, null, List.of(STAFF));
        played(TULEN, Lane.MID, null, List.of(DAGGER));

        var items = BuildSuggester.suggest(THANE, Lane.SUPPORT, seats, kits, POOL).items();

        assertThat(items.basis()).isEqualTo(Basis.NATURE);
        assertThat(items.heroes()).isEmpty();
        assertThat(items.picks()).extracting(Pick::id).containsExactlyInAnyOrder(BOW, STAFF);
    }

    @Test
    void aHeroTheWikiDoesNotDescribeIsMatchedByItsLaneAlone() {
        played(TULEN, Lane.MID, HEAL, List.of(STAFF));
        played(VIOLET, Lane.DRAGON, FLICKER, List.of(BOW));

        var suggestion = BuildSuggester.suggest(UUID.randomUUID(), Lane.MID, seats, KITS, POOL);

        assertThat(suggestion.items().basis()).isEqualTo(Basis.NATURE);
        assertThat(suggestion.items().picks()).extracting(Pick::id).containsExactly(STAFF);
        assertThat(suggestion.roles()).isEmpty();
    }

    @Test
    void aPartNobodyShowedIsSuggestedFromNothing() {
        played(THANE, Lane.SUPPORT, HEAL, List.of());

        var suggestion = suggest(TULEN, Lane.MID);

        assertThat(suggestion.spells()).isEqualTo(BuildSuggestion.Part.NONE);
        assertThat(suggestion.items().basis()).isEqualTo(Basis.NONE);
    }

    @Test
    void eachPartFallsBackOnItsOwn() {
        played(VALHEIN, Lane.DRAGON, FLICKER, List.of());
        played(VIOLET, Lane.DRAGON, null, List.of(BOW));

        var suggestion = suggest(VALHEIN, Lane.DRAGON);

        assertThat(suggestion.spells().basis()).isEqualTo(Basis.HERO);
        assertThat(suggestion.items().basis()).isEqualTo(Basis.RELATED);
    }

    @Test
    void emblemsKeepTheSlotTheyWereTakenInAndAWholeSetIsOfferedAsOne() {
        var set = List.of(new Emblem(MAIN_ONE, true, 1), new Emblem(MAIN_TWO, true, 2),
                new Emblem(MAIN_THREE, true, 3), new Emblem(SIDE_ONE, false, 1), new Emblem(SIDE_TWO, false, 2));
        seat(VALHEIN, set, List.of());
        seat(VALHEIN, set, List.of());
        seat(VALHEIN, List.of(new Emblem(MAIN_THREE, true, 3)), List.of());

        var enchantments = suggest(VALHEIN, Lane.DRAGON).enchantments();

        assertThat(enchantments.picks().getFirst()).isEqualTo(new Pick(MAIN_THREE, 3, true, 3, null, null));
        assertThat(enchantments.combos()).singleElement().satisfies(combo -> {
            assertThat(combo.games()).isEqualTo(2);
            assertThat(combo.picks()).extracting(Pick::id).containsExactly(MAIN_ONE, MAIN_TWO, MAIN_THREE, SIDE_ONE,
                    SIDE_TWO);
        });
    }

    @Test
    void aStoneNamesTheCountMostPagesHoldAndOnlyAWholePageIsACombo() {
        var page = List.of(new Stone(RED, "RED", 10), new Stone(PURPLE, "PURPLE", 10), new Stone(GREEN, "GREEN", 10));
        seat(VALHEIN, List.of(), page);
        seat(VALHEIN, List.of(), page);
        seat(VALHEIN, List.of(), List.of(new Stone(RED, "RED", 6), new Stone(OTHER_RED, "RED", 4)));
        seat(VALHEIN, List.of(), List.of(new Stone(LOW_RED, "RED", 10)));

        var arcana = suggest(VALHEIN, Lane.DRAGON).arcana();

        assertThat(arcana.games()).isEqualTo(3);
        assertThat(arcana.picks().getFirst()).isEqualTo(new Pick(RED, 3, null, null, "RED", 10));
        assertThat(arcana.picks()).extracting(Pick::id).doesNotContain(LOW_RED);
        assertThat(arcana.combos()).singleElement().satisfies(combo -> {
            assertThat(combo.games()).isEqualTo(2);
            assertThat(combo.picks()).extracting(Pick::count).containsExactly(10, 10, 10);
        });
    }

    private BuildSuggestion suggest(UUID hero, Lane lane) {
        return BuildSuggester.suggest(hero, lane, seats, KITS, POOL);
    }

    private void played(UUID hero, Lane lane, UUID spell, List<UUID> items) {
        seats.add(new SeatLoadout(UUID.randomUUID(), Instant.EPOCH.plusSeconds(60L * minute++), hero, lane, spell,
                List.of(), List.of(), items));
    }

    private void seat(UUID hero, List<Emblem> enchantments, List<Stone> arcana) {
        seats.add(new SeatLoadout(UUID.randomUUID(), Instant.EPOCH.plusSeconds(60L * minute++), hero, Lane.DRAGON,
                null, enchantments, arcana, List.of()));
    }

    private static HeroKit kit(UUID hero, Set<String> roles, Set<String> positions, Set<String> traits) {
        return new HeroKit(hero, roles, positions, traits);
    }
}
