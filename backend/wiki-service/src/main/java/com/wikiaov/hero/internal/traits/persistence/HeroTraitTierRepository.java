package com.wikiaov.hero.internal.traits.persistence;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.persistence.entity.HeroTraitTierRow;
import jakarta.persistence.LockModeType;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface HeroTraitTierRepository extends JpaRepository<HeroTraitTierRow, HeroTraitTierRow.Key> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<HeroTraitTierRow> findByTraitCode(TraitCode traitCode);
}
