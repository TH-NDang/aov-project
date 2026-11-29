package com.wikiaov.hero.internal.traits.persistence;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.persistence.entity.HeroTraitOrderRow;
import jakarta.persistence.LockModeType;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface HeroTraitOrderRepository extends JpaRepository<HeroTraitOrderRow, HeroTraitOrderRow.Key> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<HeroTraitOrderRow> findByTraitCode(TraitCode traitCode);
}
