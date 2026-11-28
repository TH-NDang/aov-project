package com.wikiaov.enchantment.internal.slug.persistence.entity;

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
 * One public slug of an enchantment in one locale (V093). A row is never deleted and only changes by being retired or
 * revived, so a slug once given keeps leading to the same entry; a database trigger enforces both.
 */
@Entity
@Table(schema = "enchantment", name = "enchantment_slug")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class EnchantmentSlug extends AssignedIdentifierEntity<UUID> {
    @Id
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID ownerId;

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

    /** A new current slug of {@code ownerId} in {@code locale}. */
    public static EnchantmentSlug current(UUID ownerId, String locale, String slug, String issuer, String subject,
            Instant at) {
        var row = new EnchantmentSlug();
        row.id = UUID.randomUUID();
        row.ownerId = ownerId;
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

    /** The slug stops being current; it keeps leading to the entry. */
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
