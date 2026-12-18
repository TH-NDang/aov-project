package com.wikiaov.hero.internal.history.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;

/**
 * A picture of a history entry, kept in media, with the hero's skin it shows when it shows one, and a short label such as
 * the skill it shows or, beside a skin, the years the art was used.
 */
@Embeddable
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class HeroHistoryImage {
    @Column(name = "asset_id", nullable = false)
    private UUID assetId;

    @Column(length = 80)
    private @Nullable String label;

    @Column(name = "skin_key", length = 64)
    private @Nullable String skinKey;
}
