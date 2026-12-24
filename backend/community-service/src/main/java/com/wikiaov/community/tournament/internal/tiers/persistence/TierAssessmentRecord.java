package com.wikiaov.community.tournament.internal.tiers.persistence;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentTier;
import com.wikiaov.community.tournament.internal.tiers.domain.TierScore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Persistable;

/**
 * The tier worked out for a published tournament, with its points and the tier it had before. When it was written into
 * the copy readers see is kept by {@link TierAssessmentRepository#publishTiers} alone.
 */
@Entity
@Table(schema = "tournament", name = "tier_assessment")
public class TierAssessmentRecord implements Persistable<UUID> {
    @Id
    private UUID tournamentId;
    @Enumerated(EnumType.STRING)
    private TournamentTier tier;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private TierScore score;
    @Enumerated(EnumType.STRING)
    private @Nullable TournamentTier previousTier;
    private Instant changedAt;
    private Instant assessedAt;
    @Transient
    private boolean stored;

    protected TierAssessmentRecord() {
    }

    public TierAssessmentRecord(UUID tournamentId, TierScore score, Instant at) {
        this.tournamentId = tournamentId;
        this.tier = score.tier();
        this.score = score;
        this.changedAt = at;
        this.assessedAt = at;
    }

    /** Takes the newest score; a tier that moved keeps the one it had. */
    public void assess(TierScore score, Instant at) {
        if (score.tier() != tier) {
            this.previousTier = tier;
            this.tier = score.tier();
            this.changedAt = at;
        }
        this.score = score;
        this.assessedAt = at;
    }

    @Override
    public UUID getId() {
        return tournamentId;
    }

    @Override
    public boolean isNew() {
        return !stored;
    }

    @PostPersist
    @PostLoad
    void markStored() {
        stored = true;
    }

    public TournamentTier getTier() {
        return tier;
    }

    public TierScore getScore() {
        return score;
    }

    public @Nullable TournamentTier getPreviousTier() {
        return previousTier;
    }

    public Instant getChangedAt() {
        return changedAt;
    }
}
