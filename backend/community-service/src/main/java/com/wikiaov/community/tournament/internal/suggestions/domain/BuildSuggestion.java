package com.wikiaov.community.tournament.internal.suggestions.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What a hero is likely to take, part by part, read from recorded games. {@code roles} are the hero's classes, which
 * a part read from {@link Basis#NATURE} was matched on together with {@code lane}.
 */
public record BuildSuggestion(
        UUID heroId,
        @Nullable Lane lane,
        List<String> roles,
        Part spells,
        Part enchantments,
        Part arcana,
        Part items
) {
    public BuildSuggestion {
        roles = List.copyOf(roles);
    }

    /**
     * Where the picks of a part come from, the first that has any: the games of the hero itself, those of the heroes
     * most like it, those of any hero of its class or of its lane, or none at all.
     */
    public enum Basis {
        HERO,
        RELATED,
        NATURE,
        NONE
    }

    /**
     * The picks of one part, the most used first. {@code games} is how many players of the {@code basis} showed the part;
     * {@code heroes} are the heroes they played, the closest first (the hero itself for {@link Basis#HERO}, none for
     * {@link Basis#NATURE}). {@code combos} are whole emblem sets or arcana pages, the most used first.
     */
    public record Part(
            Basis basis,
            int games,
            List<UUID> heroes,
            List<Pick> picks,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<Combo> combos
    ) {
        public static final Part NONE = new Part(Basis.NONE, 0, List.of(), List.of(), List.of());

        public Part {
            heroes = List.copyOf(heroes);
            picks = List.copyOf(picks);
            combos = combos == null ? List.of() : List.copyOf(combos);
        }
    }

    /**
     * One spell, emblem, stone or item and the number of players who took it. An emblem names the slot it was taken in
     * ({@code primary} and {@code tier}); a stone names its colour and the number of stones most pages hold of it.
     */
    public record Pick(
            UUID id,
            int games,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Boolean primary,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Integer tier,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String color,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Integer count
    ) {
    }

    /** A whole set of emblems or a whole arcana page, and the number of players who took exactly it. */
    public record Combo(
            List<Pick> picks,
            int games
    ) {
        public Combo {
            picks = List.copyOf(picks);
        }
    }
}
