package com.wikiaov.hero.internal.skilldemo.application;

import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoCase;
import com.wikiaov.media.MediaAssetReference;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The clips that show a hero's abilities, for readers and for editors. */
public final class SkillDemoView {
    private SkillDemoView() {
    }

    /** The hero's clips in the order the Wiki plays them. */
    public record Public(
            List<PublicDemo> items
    ) {
    }

    /**
     * @param skillKey the ability shown; null for a combo
     * @param still    the picture shown until the film plays
     */
    public record PublicDemo(
            String key,
            @Nullable String skillKey,
            BigDecimal durationSeconds,
            MediaAssetReference video,
            MediaAssetReference still,
            List<SkillDemoCase> cases
    ) {
    }

    public record Admin(
            List<Item> items
    ) {
    }

    public record Item(
            String key,
            @Nullable String skillKey,
            int position,
            BigDecimal durationSeconds,
            UUID videoAssetId,
            UUID stillAssetId,
            List<SkillDemoCase> cases,
            long version,
            Instant updatedAt
    ) {
    }
}
