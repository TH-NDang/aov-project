package com.wikiaov.terminology.internal.slug.persistence.entity;

import com.wikiaov.platform.AssignedIdentifierEntity;
import com.wikiaov.platform.PublicSlugs;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;

/**
 * One public slug of a glossary term in one locale (V093). A row is never deleted and only changes by being retired
 * or revived, so a slug once given keeps leading to the same term; a database trigger enforces both. A term is named
 * by its reference key, not by an entry id: the entries are stored again with new ids on every settings save, and a
 * term's slugs outlive its entry.
 */
@Entity
@Table(schema = "terminology", name = "term_slug")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TermSlug extends AssignedIdentifierEntity<UUID> {
    @Id
    private UUID id;

    @Column(nullable = false, updatable = false, length = 128)
    private String referenceKey;

    @Column(nullable = false, updatable = false, length = 16)
    private String locale;

    @Column(nullable = false, updatable = false, length = 120)
    private String slug;

    private @Nullable Instant retiredAt;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false, updatable = false)
    private String createdByIssuer;

    @Column(nullable = false, updatable = false)
    private String createdBySubject;

    @Version
    private long version;

    /** A new current slug of the term {@code referenceKey} in {@code locale}. */
    public static TermSlug current(String referenceKey, String locale, String slug, String issuer, String subject,
            Instant at) {
        var row = new TermSlug();
        row.id = UUID.randomUUID();
        row.referenceKey = referenceKey;
        row.locale = locale;
        row.slug = slug;
        // PostgreSQL keeps microseconds; the answer of a change must equal what a later read returns.
        row.createdAt = at.truncatedTo(ChronoUnit.MICROS);
        row.createdByIssuer = issuer;
        row.createdBySubject = subject;
        return row;
    }

    public boolean isCurrent() {
        return retiredAt == null;
    }

    /** The slug stops being current; it keeps leading to the term. */
    public void retire(Instant at) {
        // Microseconds, as PostgreSQL keeps them.
        retiredAt = at.truncatedTo(ChronoUnit.MICROS);
    }

    /** A retired slug becomes current again. */
    public void revive() {
        retiredAt = null;
    }

    public PublicSlugs.Row row() {
        return new PublicSlugs.Row(locale, slug, createdAt, retiredAt);
    }
}
