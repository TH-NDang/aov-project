package com.wikiaov.hero.internal.release.persistence.entity;

import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Persistable;

/**
 * The day a hero, or one of its skins, came out in a market (ADR-053). It follows the game's calendar rather than a
 * patch, so editors change it at once, without publishing the hero again. A release without a skin key is the hero's.
 * It lists where it was read and whether an editor has checked it against those sources.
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

    /** The source the date rests on first, then those that only confirm or contradict it. */
    @ElementCollection
    @OrderColumn(name = "position")
    @CollectionTable(schema = "hero", name = "hero_release_source", joinColumns = @JoinColumn(name = "release_id"))
    @Fetch(FetchMode.SUBSELECT)
    private List<HeroReleaseSource> sources = new ArrayList<>();

    @Column(length = 500)
    private @Nullable String note;

    @Column(name = "reviewed_at")
    private @Nullable Instant reviewedAt;

    @Column(name = "reviewed_by_issuer", columnDefinition = "text")
    private @Nullable String reviewedByIssuer;

    @Column(name = "reviewed_by_subject", columnDefinition = "text")
    private @Nullable String reviewedBySubject;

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

    /**
     * Replaces the date, how much of it is known and where it was read; the hero, skin and market stay. A release
     * recorded this way waits for review until an editor checks it.
     */
    public void correct(Details details, String issuer, String subject, Instant now) {
        datePrecision = details.datePrecision();
        releasedOn = datePrecision.normalize(details.releasedOn());
        sources = new ArrayList<>(details.sources());
        note = details.note();
        updatedAt = now;
        updatedByIssuer = issuer;
        updatedBySubject = subject;
        review(false, issuer, subject, now);
    }

    /** Marks the release as checked against its sources by this editor, or sends it back to wait for review. */
    public void review(boolean checked, String issuer, String subject, Instant now) {
        reviewedAt = checked ? now : null;
        reviewedByIssuer = checked ? issuer : null;
        reviewedBySubject = checked ? subject : null;
    }

    public boolean isReviewed() {
        return reviewedAt != null;
    }

    /** The first source the date may rest on, which readers are shown; a cross-check never stands for it. */
    public @Nullable String mainSourceUrl() {
        return sources.stream().filter(source -> source.getKind().carriesDate()).findFirst()
                .map(HeroReleaseSource::getUrl).orElse(null);
    }

    /** Whether this release already says what {@code details} says, so a repeated import changes nothing. */
    public boolean says(Details details) {
        return datePrecision == details.datePrecision()
                && releasedOn.equals(details.datePrecision().normalize(details.releasedOn()))
                && sources.equals(details.sources())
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
            List<HeroReleaseSource> sources,
            @Nullable String note
    ) {
    }
}
