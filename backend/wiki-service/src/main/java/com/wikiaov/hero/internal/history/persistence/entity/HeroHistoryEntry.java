package com.wikiaov.hero.internal.history.persistence.entity;

import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.history.domain.HeroHistoryKind;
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
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Persistable;

/**
 * A moment of a hero's history that patch notes do not hold (ADR-044). It is editorial data beside the hero's
 * versions: editing it takes effect at once.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(schema = "hero", name = "hero_history_entry")
public class HeroHistoryEntry implements Persistable<UUID> {
    @Id
    private UUID id;

    @Column(name = "hero_id", nullable = false, updatable = false)
    private UUID heroId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private HeroHistoryKind kind;

    /** Absent only for an old look whose day of change no source gives. */
    @Column(name = "happened_on")
    private @Nullable LocalDate happenedOn;

    @Enumerated(EnumType.STRING)
    @Column(name = "date_precision", length = 8)
    private @Nullable HeroHistoryDatePrecision datePrecision;

    @Column(name = "patch_variant_id")
    private @Nullable UUID patchVariantId;

    @Column(name = "former_name", length = 80)
    private @Nullable String formerName;

    @Column(name = "source_url", columnDefinition = "text")
    private @Nullable String sourceUrl;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    /** Optimistic lock, exposed to clients as {@code version} / {@code expectedVersion}. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "created_by_issuer", nullable = false, updatable = false, columnDefinition = "text")
    private String createdByIssuer;

    @Column(name = "created_by_subject", nullable = false, updatable = false, columnDefinition = "text")
    private String createdBySubject;

    @ElementCollection
    @CollectionTable(schema = "hero", name = "hero_history_text", joinColumns = @JoinColumn(name = "entry_id"))
    private List<HeroHistoryText> texts = new ArrayList<>();

    @ElementCollection
    @OrderColumn(name = "position")
    @CollectionTable(schema = "hero", name = "hero_history_image", joinColumns = @JoinColumn(name = "entry_id"))
    private List<HeroHistoryImage> images = new ArrayList<>();

    @Transient
    private boolean persisted;

    public static HeroHistoryEntry record(UUID id, UUID heroId, Details details, int sortOrder, String issuer,
            String subject, Instant now) {
        var entry = new HeroHistoryEntry();
        entry.id = id;
        entry.heroId = heroId;
        entry.sortOrder = sortOrder;
        entry.createdAt = now;
        entry.createdByIssuer = issuer;
        entry.createdBySubject = subject;
        entry.apply(details, now);
        return entry;
    }

    /** Replaces everything the entry tells; the hero and the author stay. */
    public void revise(Details details, Instant now) {
        apply(details, now);
    }

    private void apply(Details details, Instant now) {
        kind = details.kind();
        happenedOn = details.happenedOn() == null || details.datePrecision() == null
                ? null
                : details.datePrecision().normalize(details.happenedOn());
        datePrecision = happenedOn == null ? null : details.datePrecision();
        patchVariantId = details.patchVariantId();
        formerName = details.formerName();
        sourceUrl = details.sourceUrl();
        // New lists, so the old rows are removed before the new ones go in and a reordered image breaks no key.
        texts = new ArrayList<>(details.texts());
        images = new ArrayList<>(details.images());
        updatedAt = now;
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

    /** What an editor sets on an entry, already checked; an undated old look has neither date nor precision. */
    public record Details(
            HeroHistoryKind kind,
            @Nullable LocalDate happenedOn,
            @Nullable HeroHistoryDatePrecision datePrecision,
            @Nullable UUID patchVariantId,
            @Nullable String formerName,
            @Nullable String sourceUrl,
            List<HeroHistoryText> texts,
            List<HeroHistoryImage> images
    ) {
    }
}
