package com.wikiaov.hero.internal.skinfeature.persistence.entity;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import org.springframework.data.domain.Persistable;

/**
 * The lines a skin's detail panel lists in one market's client, in the game's order (ADR-064). It follows the game
 * rather than a patch, so editors change it at once, without publishing the hero again. A list with no lines says the
 * game shows no panel for the skin. One marked almost none keeps the game's lines, but readers are told the skin has
 * almost no effects.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(schema = "hero", name = "hero_skin_feature_list")
public class SkinFeatureList implements Persistable<UUID> {
    @Id
    private UUID id;

    @Column(name = "hero_id", nullable = false, updatable = false)
    private UUID heroId;

    @Column(name = "skin_key", nullable = false, length = 64, updatable = false)
    private String skinKey;

    @Column(name = "region_code", nullable = false, length = 16, updatable = false)
    private String regionCode;

    @ElementCollection
    @OrderColumn(name = "position")
    @CollectionTable(schema = "hero", name = "hero_skin_feature_line", joinColumns = @JoinColumn(name = "list_id"))
    @Fetch(FetchMode.SUBSELECT)
    private List<SkinFeatureLine> lines = new ArrayList<>();

    @Column(name = "almost_none", nullable = false)
    private boolean almostNone;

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

    public static SkinFeatureList record(UUID heroId, String skinKey, String regionCode, List<SkinFeatureLine> lines,
            boolean almostNone, String issuer, String subject, Instant now) {
        var list = new SkinFeatureList();
        list.id = UUID.randomUUID();
        list.heroId = heroId;
        list.skinKey = skinKey;
        list.regionCode = regionCode;
        list.createdAt = now;
        list.rewrite(lines, almostNone, issuer, subject, now);
        return list;
    }

    /** Replaces every line with these, in this order, and the mark; the skin and market stay. */
    public void rewrite(List<SkinFeatureLine> lines, boolean almostNone, String issuer, String subject, Instant now) {
        this.lines = new ArrayList<>(lines);
        this.almostNone = almostNone;
        updatedAt = now;
        updatedByIssuer = issuer;
        updatedBySubject = subject;
    }

    /** Whether the list already holds exactly these lines and this mark, so a repeated import changes nothing. */
    public boolean says(List<SkinFeatureLine> wanted, boolean wantedAlmostNone) {
        return almostNone == wantedAlmostNone && lines.equals(wanted);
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
}
