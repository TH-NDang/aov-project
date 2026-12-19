package com.wikiaov.hero.internal.history.persistence;

import com.wikiaov.hero.internal.history.persistence.entity.HeroHistoryEntry;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface HeroHistoryEntryRepository extends JpaRepository<HeroHistoryEntry, UUID> {
    /** Oldest first, an undated old look last (PostgreSQL sorts nulls last); a day keeps the order of adding. */
    List<HeroHistoryEntry> findByHeroIdOrderByHappenedOnAscSortOrderAsc(UUID heroId);

    Optional<HeroHistoryEntry> findByIdAndHeroId(UUID id, UUID heroId);

    @Query("SELECT COALESCE(MAX(e.sortOrder), 0) FROM HeroHistoryEntry e WHERE e.heroId = :heroId")
    int lastSortOrder(@Param("heroId") UUID heroId);

    @Query("SELECT DISTINCT e FROM HeroHistoryEntry e JOIN e.images i WHERE i.assetId = :assetId")
    List<HeroHistoryEntry> findByImage(@Param("assetId") UUID assetId);
}
