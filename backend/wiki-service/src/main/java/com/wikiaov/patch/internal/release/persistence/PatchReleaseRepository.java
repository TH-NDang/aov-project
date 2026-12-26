package com.wikiaov.patch.internal.release.persistence;

import com.wikiaov.patch.internal.release.persistence.entity.PatchRelease;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface PatchReleaseRepository extends JpaRepository<PatchRelease, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from PatchRelease e where e.id = :id")
    Optional<PatchRelease> lockById(UUID id);

    List<PatchRelease> findBySeasonIdAndRegionId(UUID seasonId, UUID regionId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from PatchRelease e where e.patchVariantId = :variantId order by e.id")
    List<PatchRelease> lockByPatchVariantId(UUID variantId);

    List<PatchRelease> findByPatchVariantIdOrderByEffectiveAtAsc(UUID patchVariantId);

    @Query("select r.regionId as regionId,r.patchVariantId as variantId from PatchRelease r where r.id=:id")
    Optional<Target> targetById(UUID id);

    /** Whether another patch's release in the region would come out of ruleset order next to one at {@code at}. */
    @Query("select count(r)>0 from PatchRelease r join PatchVariant v on v.id=r.patchVariantId "
            + "where r.regionId=:regionId and r.status=com.wikiaov.patch.internal.domain.PatchReleaseStatus.SCHEDULED and v.rulesetId=:rulesetId "
            + "and r.patchVariantId<>:variantId "
            + "and ((r.effectiveAt<=:at and v.rulesetOrdinal>=:ordinal) "
            + "or (r.effectiveAt>=:at and v.rulesetOrdinal<=:ordinal))")
    boolean contradictsTimeline(UUID regionId, UUID rulesetId, UUID variantId, Instant at, long ordinal);

    /** The latest place in the ruleset of another patch the region has had by {@code at}. */
    @Query("select max(v.rulesetOrdinal) from PatchRelease r join PatchVariant v on v.id=r.patchVariantId "
            + "where r.regionId=:regionId and r.status=com.wikiaov.patch.internal.domain.PatchReleaseStatus.SCHEDULED "
            + "and v.rulesetId=:rulesetId and r.patchVariantId<>:variantId and r.effectiveAt<=:at")
    Optional<Long> latestOrdinalBefore(UUID regionId, UUID rulesetId, UUID variantId, Instant at);

    interface Target {
        UUID getRegionId();

        UUID getVariantId();
    }
}
