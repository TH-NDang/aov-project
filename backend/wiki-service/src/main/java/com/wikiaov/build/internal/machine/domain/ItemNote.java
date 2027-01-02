package com.wikiaov.build.internal.machine.domain;

import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What a run knows of one item at its version (ADR-103), told once for all its builds.
 *
 * @param fresh  whether the version brought the item
 * @param part   the place it takes in a build whatever it gives; null for an item judged by what it gives
 * @param suits  what of a kit makes the most of it
 * @param guards the damage it guards against
 * @param use    what it does, in a player's words, by locale
 */
public record ItemNote(
        UUID itemId,
        boolean fresh,
        @Nullable Part part,
        @Nullable Suits suits,
        @Nullable Guards guards,
        Map<String, String> use
) {
    public ItemNote {
        use = Map.copyOf(use);
    }

    public enum Part {
        BOOTS,
        JUNGLE,
        SUPPORT
    }

    public enum Suits {
        /** Each basic attack counts. */
        BASIC_ATTACKS,
        /** The basic attack after an ability is stronger. */
        ATTACK_AFTER_ABILITY,
        /** Abilities that hit do more. */
        ABILITIES,
        /** Abilities are ready sooner. */
        COOLDOWN,
        /** Control wears off sooner. */
        CONTROL,
        TOUGHNESS,
        DAMAGE_AND_TOUGHNESS,
        /** A way out of a moment that would have been the end. */
        SURVIVAL,
        PENETRATION
    }

    public enum Guards {
        PHYSICAL,
        MAGICAL,
        BOTH
    }
}
