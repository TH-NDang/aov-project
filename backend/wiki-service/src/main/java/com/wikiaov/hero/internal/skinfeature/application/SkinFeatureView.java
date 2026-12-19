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

    /** Each skin of a hero that has lines recorded in the market; a skin with none has no entry. */
    public record Admin(
            String region,
            List<Item> skins
    ) {
    }

    public record Item(
            UUID heroId,
            String skinKey,
            List<Line> lines,
            long version,
            Instant updatedAt
    ) {
    }

    /**
     * @param kind the glyph in front of the line; absent for a heading
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Line(
            @Nullable SkinFeatureKind kind,
            String text
    ) {
    }

    /** What readers see: each skin of the hero that has lines in the market, by skin key. */
    public record Public(
            String region,
            List<PublicSkin> skins
    ) {
    }

    public record PublicSkin(
            String skinKey,
            List<Line> lines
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
