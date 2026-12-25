package com.wikiaov.community.tournament.internal.tiers.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TierRuleRepository extends JpaRepository<TierRuleRecord, UUID> {
    /** The rule in force first; the one that came with the import last. */
    @Query("SELECT rule FROM TierRuleRecord rule ORDER BY rule.appliedAt DESC NULLS LAST")
    List<TierRuleRecord> newestFirst();
}
