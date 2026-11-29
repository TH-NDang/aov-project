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

/** Where an editor placed a hero among the heroes that have a trait, 1 the strongest (ADR-040). */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(schema = "hero", name = "hero_trait_order")
@IdClass(HeroTraitOrderRow.Key.class)
public class HeroTraitOrderRow extends AssignedIdentifierEntity<HeroTraitOrderRow.Key> {
    @Id
    @Enumerated(EnumType.STRING)
    private TraitCode traitCode;

    @Id
    private UUID heroId;

    @Setter
    private int position;

    @Setter
    private Instant updatedAt;

    public static HeroTraitOrderRow of(TraitCode traitCode, UUID heroId) {
        var row = new HeroTraitOrderRow();
        row.traitCode = traitCode;
        row.heroId = heroId;
        return row;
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
