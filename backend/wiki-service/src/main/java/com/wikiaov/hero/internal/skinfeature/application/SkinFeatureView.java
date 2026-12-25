package com.wikiaov.hero.internal.skinfeature.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.hero.internal.skinfeature.domain.SkinFeatureKind;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The lines of skins' detail panels (ADR-064), as Admin and the Wiki read them. */
public final class SkinFeatureView {
    private SkinFeatureView() {
    }

    /**
     * Each skin of a hero recorded in the market. One without lines was checked and has no panel in the game; one not
     * recorded yet has no entry. One marked almost none has lines that change next to nothing.
     */
    public record Admin(
            String region,
            List<Item> skins
    ) {
    }

    public record Item(
            UUID heroId,
            String skinKey,
            List<Line> lines,
            boolean almostNone,
            long version,
            Instant updatedAt
    ) {
    }

    /**
     * @param kind           the glyph in front of the line; absent for a heading
     * @param translatedFrom the game's words the Wiki translated the line from; absent for a line in the game's own words
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Line(
            @Nullable SkinFeatureKind kind,
            String text,
            @Nullable String translatedFrom
    ) {
    }

    /** What readers see: each skin of the hero recorded in the market, by skin key, with or without lines. */
    public record Public(
            String region,
            List<PublicSkin> skins
    ) {
    }

    /**
     * @param almostNone whether the Wiki says above the lines that the skin has almost no effects
     */
    public record PublicSkin(
            String skinKey,
            List<Line> lines,
            boolean almostNone
    ) {
    }

    /**
     * What an import did: lists it recorded, rewrote, found already the same, and kept because they were recorded
     * before and the import did not ask to replace them.
     */
    public record ImportResult(
            int created,
            int updated,
            int unchanged,
            int skipped
    ) {
    }
}
