package com.wikiaov.terminology.internal.clip.persistence.entity;

import com.wikiaov.platform.AssignedIdentifierEntity;
import com.wikiaov.terminology.internal.clip.domain.ClipCaption;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * The clip that shows what a glossary term means (V123). It is keyed by the term's reference key, because the term's
 * entry gets a new id on every settings save.
 */
@Entity
@Table(schema = "terminology", name = "term_clip")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TermClip extends AssignedIdentifierEntity<UUID> {
    @Id
    private UUID id;

    @Column(nullable = false, updatable = false, length = 128)
    private String referenceKey;

    @Column(nullable = false)
    private UUID videoAssetId;

    @Column(nullable = false)
    private UUID stillAssetId;

    /** How fast the clip runs against the game: 1 as played, 4 for four times faster, 0.5 for half as fast. */
    @Column(nullable = false, precision = 4, scale = 2)
    private BigDecimal speed;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<ClipCaption> captions;

    @Version
    @Column(name = "lock_version", nullable = false)
    private long version;

    @Column(nullable = false)
    private Instant updatedAt;

    @Column(nullable = false, columnDefinition = "text")
    private String updatedByIssuer;

    @Column(nullable = false, columnDefinition = "text")
    private String updatedBySubject;

    public static TermClip of(String referenceKey) {
        var clip = new TermClip();
        clip.id = UUID.randomUUID();
        clip.referenceKey = referenceKey;
        return clip;
    }

    /** Replaces everything the clip shows and says. */
    public void show(UUID video, UUID still, BigDecimal clipSpeed, List<ClipCaption> words, String issuer,
            String subject, Instant at) {
        videoAssetId = video;
        stillAssetId = still;
        speed = clipSpeed;
        captions = List.copyOf(words);
        updatedAt = at;
        updatedByIssuer = issuer;
        updatedBySubject = subject;
    }
}
