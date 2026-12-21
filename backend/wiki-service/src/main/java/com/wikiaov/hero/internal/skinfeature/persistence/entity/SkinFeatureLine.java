package com.wikiaov.hero.internal.skinfeature.persistence.entity;

import com.wikiaov.hero.internal.skinfeature.domain.SkinFeatureKind;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;

/** One line of a skin's detail panel: the glyph in front of it, none for a heading, and the game's words. */
@Embeddable
@Getter
@EqualsAndHashCode
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class SkinFeatureLine {
    @Enumerated(EnumType.STRING)
    @Column(length = 16)
    private @Nullable SkinFeatureKind kind;

    @Column(nullable = false, length = 200)
    private String text;
}
