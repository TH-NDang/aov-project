package com.wikiaov.community.tournament.internal.suggestions.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What one player of a recorded game took with their hero: the spell, the emblems, the arcana stones and the items,
 * by their wiki ids. {@code at} is when the game was last written, which tells a recent choice from an old one.
 */
public record SeatLoadout(
        UUID gameId,
        Instant at,
        UUID heroId,
        @Nullable Lane lane,
        @Nullable UUID spell,
        List<Emblem> enchantments,
        List<Stone> arcana,
        List<UUID> items
) {
    public SeatLoadout {
        enchantments = enchantments == null ? List.of() : List.copyOf(enchantments);
        arcana = arcana == null ? List.of() : List.copyOf(arcana);
        items = items == null ? List.of() : List.copyOf(items);
    }

    /** Whether anything of the loadout is known. */
    public boolean shown() {
        return spell != null || !enchantments.isEmpty() || !arcana.isEmpty() || !items.isEmpty();
    }

    /** An emblem in a slot of the main branch or of the other branches, at its tier. */
    public record Emblem(
            UUID id,
            boolean primary,
            @Nullable Integer tier
    ) {
    }

    /** A kind of arcana stone, its colour and how many of it the page holds. */
    public record Stone(
            UUID id,
            @Nullable String color,
            int count
    ) {
    }
}
