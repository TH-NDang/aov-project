package com.wikiaov.community.tournament.internal.tiers.application;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Tournament;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentTier;
import com.wikiaov.community.tournament.internal.tiers.domain.TierScore;
import com.wikiaov.community.tournament.internal.tiers.persistence.TierAssessmentRecord;
import com.wikiaov.community.tournament.internal.tiers.persistence.TierAssessmentRepository;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;

/** What was worked out of a tournament's tier. Runs inside the transaction of its caller. */
@Service
public class TierAssessments {
    private final TierAssessmentRepository repository;

    public TierAssessments(TierAssessmentRepository repository) {
        this.repository = repository;
    }

    /**
     * The tier its points give a tournament, with the points. {@code previousTier} is the one they gave before
     * {@code changedAt}, absent while it never moved. A pinned tournament shows its pinned tier instead.
     */
    public record Assessment(
            TierScore score,
            @Nullable TournamentTier previousTier,
            Instant changedAt
    ) {
        private static Assessment of(TierAssessmentRecord row) {
            return new Assessment(row.getScore(), row.getPreviousTier(), row.getChangedAt());
        }
    }

    public Optional<Assessment> of(UUID tournamentId) {
        return repository.findById(tournamentId).map(Assessment::of);
    }

    /**
     * A tournament an editor saves, in the tier it stands in: the one they pinned, or the one its points give. The tier
     * they chose holds only until points are known.
     */
    public Tournament settled(@Nullable UUID tournamentId, Tournament content) {
        if (content.tierPin() != null) {
            return content.inTier(content.tierPin().tier());
        }

        return tournamentId == null
                ? content
                : repository.findById(tournamentId).map(row -> content.inTier(row.getTier())).orElse(content);
    }
}
