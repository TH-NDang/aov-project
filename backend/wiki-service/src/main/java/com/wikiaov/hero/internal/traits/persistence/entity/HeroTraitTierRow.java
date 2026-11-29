package com.wikiaov.hero.internal.traits.persistence.entity;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** The tier an editor gave a trait in a hero's kit, compared with the other heroes that have it (ADR-040). */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(schema = "hero", name = "hero_trait_tier")
@IdClass(HeroTraitTierRow.Key.class)
public class HeroTraitTierRow extends AssignedIdentifierEntity<HeroTraitTierRow.Key> {
    @Id
    @Enumerated(EnumType.STRING)
    private TraitCode traitCode;

    @Id
    private UUID heroId;

    /** Stored as {@code SMALLINT}; read and written as an {@code int}. */
    private short tier;

    @Setter
    private Instant updatedAt;

    public static HeroTraitTierRow of(TraitCode traitCode, UUID heroId) {
        var row = new HeroTraitTierRow();
        row.traitCode = traitCode;
        row.heroId = heroId;
        return row;
    }

    public int getTier() {
        return tier;
    }

    public void setTier(int tier) {
        this.tier = (short) tier;
    }

    @Override
    public Key getId() {
        return new Key(traitCode, heroId);
    }

    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        public TraitCode traitCode;
        public UUID heroId;
    }
}
