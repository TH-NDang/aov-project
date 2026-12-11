package com.wikiaov.hero.internal.authoring.persistence;

import com.wikiaov.hero.internal.authoring.persistence.entity.HeroIdentity;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface HeroIdentityRepository
        extends
            JpaRepository<HeroIdentity, UUID>,
            JpaSpecificationExecutor<HeroIdentity> {
    @Query("select h from HeroIdentity h where h.code=:code or h.id in (select a.heroId from HeroCodeAlias a where a.legacyCode=:code)")
    Optional<HeroIdentity> findByCode(String code);

    /** Current codes only; legacy codes still resolve one at a time through {@link #findByCode}. */
    List<HeroIdentity> findByCodeIn(Collection<String> codes);

    /** Every code a hero had before, with the hero it still names (V019, V111). */
    @Query("select a.heroId as heroId, a.legacyCode as code from HeroCodeAlias a order by a.legacyCode")
    List<LegacyCode> legacyCodes();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select h from HeroIdentity h where h.id = :id")
    Optional<HeroIdentity> lockById(UUID id);

    interface LegacyCode {
        UUID getHeroId();

        String getCode();
    }
}
