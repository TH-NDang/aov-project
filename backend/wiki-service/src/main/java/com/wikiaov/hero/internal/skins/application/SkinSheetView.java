package com.wikiaov.hero.internal.skins.application;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Every published skin of the game in one list, with what Admin fills in for many skins at once.
 *
 * @param skins  by hero code, then in the order of the hero's page
 * @param badges the badges those skins carry, by code
 */
public record SkinSheetView(
        List<Skin> skins,
        List<Badge> badges
) {
    /**
     * @param rarityCode the code of its badge; null while it has none
     * @param headUrl    a small picture of it; null while it has no usable one
     */
    public record Skin(
            UUID heroId,
            String skinKey,
            @Nullable String rarityCode,
            List<Name> names,
            @Nullable String headUrl
    ) {
    }

    public record Name(
            String locale,
            String name
    ) {
    }

    /** A badge as Vietnamese readers see it. */
    public record Badge(
            String code,
            String name,
            @Nullable String iconUrl
    ) {
    }
}
