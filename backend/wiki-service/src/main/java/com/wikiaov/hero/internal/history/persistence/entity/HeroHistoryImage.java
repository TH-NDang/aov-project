package com.wikiaov.hero.internal.history.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;

/** A picture of a history entry, kept in media, with a short label such as the skin or skill it shows. */
@Embeddable
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class HeroHistoryImage {
    @Column(name = "asset_id", nullable = false)
    private UUID assetId;

    @Column(length = 80)
    private @Nullable String label;
}
