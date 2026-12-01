package com.wikiaov.community.tournament.internal.suggestions.domain;

import java.util.Set;
import java.util.UUID;

/**
 * What may be suggested, by wiki id: the spells, emblems, arcana stones and items a catalog holds. A caller narrows it to
 * the parts it asks for, such as the finished items and the stones of tier III alone; a part outside it is never
 * suggested and a loadout is read without it.
 */
public record SuggestionPool(
        Set<UUID> spells,
        Set<UUID> enchantments,
        Set<UUID> arcana,
        Set<UUID> items
) {
    public SuggestionPool {
        spells = Set.copyOf(spells);
        enchantments = Set.copyOf(enchantments);
        arcana = Set.copyOf(arcana);
        items = Set.copyOf(items);
    }
}
