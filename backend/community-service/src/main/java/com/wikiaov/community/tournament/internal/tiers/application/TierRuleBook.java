package com.wikiaov.community.tournament.internal.tiers.application;

import com.wikiaov.community.tournament.internal.tiers.domain.TierMethod;
import com.wikiaov.community.tournament.internal.tiers.domain.TierRules;
import com.wikiaov.community.tournament.internal.tiers.persistence.TierRuleRecord;
import com.wikiaov.community.tournament.internal.tiers.persistence.TierRuleRepository;
import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Every rule tournaments were put in tiers by, kept as the measure moves on (ADR-080). */
@Service
public class TierRuleBook {
    private static final TierMethod METHOD = TierMethod.POINTS;

    private final TierRuleRepository repository;

    public TierRuleBook(TierRuleRepository repository) {
        this.repository = repository;
    }

    /**
     * A rule and when it came; {@code appliedAt} is absent for the one the first tournaments were imported with. {@code
     * moved} tournaments changed their tier with it. Only points have {@code rules}.
     */
    public record View(
            TierMethod method,
            @Nullable Instant appliedAt,
            @Nullable Integer moved,
            @Nullable TierRules rules
    ) {
        private static View of(TierRuleRecord row) {
            return new View(row.getMethod(), row.getAppliedAt(), row.getMoved(), row.getRules());
        }
    }

    /** The rule in force first. */
    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public List<View> all() {
        return repository.newestFirst().stream().map(View::of).toList();
    }

    /**
     * Notes the rules tiers were just worked out by, as a new line when they differ from the last ones. Runs inside the
     * transaction that writes the tiers, {@code moved} of which changed.
     */
    void keep(TierRules rules, int moved, Instant now) {
        var last = repository.newestFirst().stream().findFirst().orElse(null);
        boolean holds = last != null && last.getMethod() == METHOD
                && (last.getRules() == null || last.getRules().samePointsAs(rules));
        if (holds) {
            last.setRules(rules);
        } else {
            repository.save(new TierRuleRecord(METHOD, rules, moved, now));
        }
    }
}
