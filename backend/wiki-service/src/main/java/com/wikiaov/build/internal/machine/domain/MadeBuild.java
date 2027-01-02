package com.wikiaov.build.internal.machine.domain;

import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * What the machine chose for one way to play a hero and why (ADR-103), stored as it was worked out. Reasons are numbers
 * and identifiers, never sentences, so each front end words them in the reader's language. Percentages are whole
 * numbers; {@code damage} and {@code toughness} tell how a ten-second fight changes.
 *
 * @param kit       what of the kit the reasons lean on
 * @param ownBuilds how many real builds of this hero, played this way, were read
 * @param like      the heroes with the most similar kit, whose builds were read as well
 * @param previous  the build of the version before, worked out the same way; empty for a hero that had none
 * @param picks     the six items in buying order
 * @param tries     items worth a try that did not make the build
 * @param swaps     what to change against one kind of enemy team
 */
public record MadeBuild(
        Kit kit,
        int ownBuilds,
        List<UUID> like,
        List<UUID> previous,
        List<Pick> picks,
        List<Trial> tries,
        List<Swap> swaps
) {
    public MadeBuild {
        like = List.copyOf(like);
        previous = List.copyOf(previous);
        picks = List.copyOf(picks);
        tries = List.copyOf(tries);
        swaps = List.copyOf(swaps);
    }

    /** Every item its reasons name. */
    public Stream<UUID> namedItems() {
        return Stream.of(previous.stream(),
                picks.stream().flatMap(pick -> Stream.concat(Stream.of(pick.itemId()),
                        pick.next().stream().map(Runner::itemId))),
                tries.stream().flatMap(trial -> Stream.of(trial.itemId(), trial.replaces())),
                swaps.stream().flatMap(swap -> Stream.of(swap.out(), swap.in()))).flatMap(ids -> ids);
    }

    /**
     * How the hero fights with this build.
     *
     * @param basicShare   the percent of their damage that comes from basic attacks
     * @param healthScales whether more health of their own makes their abilities hit harder
     */
    public record Kit(
            int basicShare,
            boolean ranged,
            boolean healthScales
    ) {
    }

    /**
     * One chosen item.
     *
     * @param fresh      whether the version brought the item
     * @param ownCount   in how many of the {@code ownTotal} real builds of the hero it stands
     * @param like       how often the similar heroes take it
     * @param damage     how much harder the hero hits once it is bought on top of the items before it, and
     *                   {@code toughness} how much longer they stand
     * @param sources    the stats most of that comes from, as item stat codes, or {@code passive}
     * @param next       the items that came next for this slot
     * @param rankBefore the item's place by the numbers among all items in the version before, {@code rankAfter} now;
     *                   told only where the version moved it
     */
    public record Pick(
            UUID itemId,
            boolean fresh,
            int ownCount,
            int ownTotal,
            List<LikeUse> like,
            int damage,
            int toughness,
            List<String> sources,
            List<Runner> next,
            @Nullable Integer rankBefore,
            @Nullable Integer rankAfter
    ) {
        public Pick {
            like = List.copyOf(like);
            sources = List.copyOf(sources);
            next = List.copyOf(next);
        }
    }

    public record LikeUse(
            UUID heroId,
            int count,
            int total
    ) {
    }

    /**
     * An item that came next for a slot: how the fight would change with it, or, for boots and other items the numbers
     * do not tell apart, {@code share}, the percent of players who take it.
     */
    public record Runner(
            UUID itemId,
            @Nullable Integer damage,
            @Nullable Integer toughness,
            @Nullable Integer share
    ) {
    }

    /** An item to try in the place of {@code replaces}, and how the fight changes with it. */
    public record Trial(
            UUID itemId,
            UUID replaces,
            @Nullable Integer rankBefore,
            int rankAfter,
            int damage,
            int toughness
    ) {
    }

    /** One item to take out and one to put in against a kind of enemy team. */
    public record Swap(
            Opponent against,
            UUID out,
            UUID in,
            int damage,
            int toughness
    ) {
    }
}
