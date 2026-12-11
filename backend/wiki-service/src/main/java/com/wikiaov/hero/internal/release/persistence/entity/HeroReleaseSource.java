package com.wikiaov.hero.internal.release.persistence.entity;

import com.wikiaov.hero.internal.release.domain.HeroReleaseSourceKind;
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

/** One place a release date was read, with what kind of place it is and a short note of what it shows. */
@Embeddable
@Getter
@EqualsAndHashCode
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
public class HeroReleaseSource {
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private HeroReleaseSourceKind kind;

    @Column(nullable = false, columnDefinition = "text")
    private String url;

    @Column(length = 200)
    private @Nullable String note;
}
