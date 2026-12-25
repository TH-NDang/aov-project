package com.wikiaov.community.tournament.internal.tiers.persistence;

import com.wikiaov.community.tournament.internal.tiers.domain.TierMethod;
import com.wikiaov.community.tournament.internal.tiers.domain.TierRules;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

/** A rule tournaments were put in tiers by, from {@code appliedAt} until the next one. */
@Entity
@Table(schema = "tournament", name = "tier_rule")
public class TierRuleRecord {
    @Id
    private UUID id;
    @Enumerated(EnumType.STRING)
    private TierMethod method;
    private @Nullable Instant appliedAt;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private @Nullable TierRules rules;
    private @Nullable Integer moved;

    protected TierRuleRecord() {
    }

    public TierRuleRecord(TierMethod method, TierRules rules, int moved, Instant appliedAt) {
        this.id = UUID.randomUUID();
        this.method = method;
        this.rules = rules;
        this.moved = moved;
        this.appliedAt = appliedAt;
    }

    public TierMethod getMethod() {
        return method;
    }

    public @Nullable Instant getAppliedAt() {
        return appliedAt;
    }

    public @Nullable TierRules getRules() {
        return rules;
    }

    public void setRules(TierRules rules) {
        this.rules = rules;
    }

    public @Nullable Integer getMoved() {
        return moved;
    }
}
