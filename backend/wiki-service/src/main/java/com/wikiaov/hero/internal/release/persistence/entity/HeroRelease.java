package com.wikiaov.hero.internal.release.persistence.entity;

import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Persistable;

/**
 * The day a hero, or one of its skins, came out in a market (ADR-053). It follows the game's calendar rather than a
 * patch, so editors change it at once, without publishing the hero again. A release without a skin key is the hero's.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(schema = "hero", name = "hero_release")
public class HeroRelease implements Persistable<UUID> {
    @Id
    private UUID id;

    @Column(name = "hero_id", nullable = false, updatable = false)
    private UUID heroId;

    @Column(name = "skin_key", length = 64, updatable = false)
    private @Nullable String skinKey;

    @Column(name = "region_code", nullable = false, length = 16, updatable = false)
    private String regionCode;

    @Column(name = "released_on", nullable = false)
    private LocalDate releasedOn;

    @Enumerated(EnumType.STRING)
    @Column(name = "date_precision", nullable = false, length = 8)
    private HeroHistoryDatePrecision datePrecision;

    @Column(name = "source_url", columnDefinition = "text")
    private @Nullable String sourceUrl;

    @Column(length = 500)
    private @Nullable String note;

    /** Optimistic lock, exposed to clients as {@code version} / {@code expectedVersion}. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "updated_by_issuer", nullable = false, columnDefinition = "text")
    private String updatedByIssuer;

    @Column(name = "updated_by_subject", nullable = false, columnDefinition = "text")
    private String updatedBySubject;

    @Transient
    private boolean persisted;

    public static HeroRelease record(UUID heroId, @Nullable String skinKey, String regionCode, Details details,
            String issuer, String subject, Instant now) {
        var release = new HeroRelease();
        release.id = UUID.randomUUID();
        release.heroId = heroId;
        release.skinKey = skinKey;
        release.regionCode = regionCode;
        release.createdAt = now;
        release.correct(details, issuer, subject, now);
        return release;
    }

    /** Replaces the date, how much of it is known and where it was read; the hero, skin and market stay. */
    public void correct(Details details, String issuer, String subject, Instant now) {
        datePrecision = details.datePrecision();
        releasedOn = datePrecision.normalize(details.releasedOn());
        sourceUrl = details.sourceUrl();
        note = details.note();
        updatedAt = now;
        updatedByIssuer = issuer;
        updatedBySubject = subject;
    }

    /** Whether this release already says what {@code details} says, so a repeated import changes nothing. */
    public boolean says(Details details) {
        return datePrecision == details.datePrecision()
                && releasedOn.equals(details.datePrecision().normalize(details.releasedOn()))
                && Objects.equals(sourceUrl, details.sourceUrl())
                && Objects.equals(note, details.note());
    }

    @Override
    public boolean isNew() {
        return !persisted;
    }

    @PostPersist
    @PostLoad
    void markPersisted() {
        persisted = true;
    }

    /** What an editor sets on a release, already checked. */
    public record Details(
            LocalDate releasedOn,
            HeroHistoryDatePrecision datePrecision,
            @Nullable String sourceUrl,
            @Nullable String note
    ) {
    }
}
