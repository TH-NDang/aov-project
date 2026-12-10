package com.wikiaov.patch.internal.authoring.persistence;

import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.patch.PatchVariantTitle;
import com.wikiaov.patch.internal.authoring.persistence.entity.PatchVariant;
import com.wikiaov.patch.internal.domain.PatchVariantStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface PatchVariantRepository extends JpaRepository<PatchVariant, UUID> {
    @Query("select new com.wikiaov.patch.PatchVariantReference(v.id,v.patchId,v.rulesetId,v.seasonId,"
            + "v.rulesetOrdinal,v.status=com.wikiaov.patch.internal.domain.PatchVariantStatus.PUBLISHED) from PatchVariant v where v.rulesetId=:rulesetId")
    List<PatchVariantReference> referencesByRuleset(UUID rulesetId);

    @Query("select p.code from PatchVariant v join GamePatch p on p.id=v.patchId where v.id=:variantId")
    Optional<String> patchCode(UUID variantId);

    @Query("""
            select new com.wikiaov.patch.PatchVariantTitle(v.id,p.code,t.locale,t.title)
            from PatchVariant v join GamePatch p on p.id=v.patchId
            left join GamePatchTranslation t on t.patchId=p.id
            order by p.sequence desc,v.id,t.locale
            """)
    List<PatchVariantTitle> titles();

    List<PatchVariant> findBySeasonId(UUID seasonId);

    List<PatchVariant> findByTestOpenedOnIsNotNull();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from PatchVariant e where e.id = :id")
    Optional<PatchVariant> lockById(UUID id);

    List<PatchVariant> findByPatchIdOrderByRulesetOrdinalAsc(UUID patchId);

    List<PatchVariant> findByRulesetIdAndRulesetOrdinalGreaterThanEqualOrderByRulesetOrdinalDesc(
            UUID rulesetId, long ordinal);

    @Query("select new com.wikiaov.patch.internal.authoring.persistence.SeasonVariant(v.id,v.rulesetOrdinal,s.ordinal) "
            + "from PatchVariant v left join RankedSeason s on s.id=v.seasonId "
            + "where v.rulesetId=:rulesetId order by v.rulesetOrdinal")
    List<SeasonVariant> orderedSeasonVariants(UUID rulesetId);

    @Query("select v.rulesetId as rulesetId,v.rulesetOrdinal as ordinal,v.status as status "
            + "from PatchVariant v where v.id=:id")
    Optional<Snapshot> snapshotById(UUID id);

    interface Snapshot {
        UUID getRulesetId();

        long getOrdinal();

        PatchVariantStatus getStatus();
    }

    default void makeOrdinalSpace(UUID rulesetId, long ordinal) {
        for (var variant : findByRulesetIdAndRulesetOrdinalGreaterThanEqualOrderByRulesetOrdinalDesc(rulesetId,
                ordinal)) {
            variant.setRulesetOrdinal(Math.addExact(variant.getRulesetOrdinal(), 1));
            // Descending flushes avoid transient collisions with the unique ruleset ordinal.
            flush();
        }
    }
}
