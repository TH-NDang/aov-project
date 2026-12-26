package com.wikiaov.patch.internal.authoring.persistence;

import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.patch.PatchVariantTitle;
import com.wikiaov.patch.internal.authoring.persistence.entity.PatchVariant;
import com.wikiaov.patch.internal.domain.PatchVariantStatus;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface PatchVariantRepository extends JpaRepository<PatchVariant, UUID> {
    /** The variants of a ruleset where readers place them at {@code at}: {@link PatchVariant#readingOrdinal}. */
    @Query("select new com.wikiaov.patch.PatchVariantReference(v.id,v.patchId,v.rulesetId,v.seasonId,"
            + "case when v.testOpenedOn is not null and (v.outAt is null or v.outAt>:at) then v.rulesetOrdinal+"
            + PatchVariant.NOT_OUT + "L else v.rulesetOrdinal end,"
            + "v.status=com.wikiaov.patch.internal.domain.PatchVariantStatus.PUBLISHED) "
            + "from PatchVariant v where v.rulesetId=:rulesetId")
    List<PatchVariantReference> referencesByRuleset(UUID rulesetId, Instant at);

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

    /** Whether a patch placed after {@code ordinal} is already out in an open market. */
    @Query("select count(v)>0 from PatchVariant v "
            + "where v.rulesetId=:rulesetId and v.rulesetOrdinal>:ordinal and v.outAt<=:at")
    boolean laterPatchOut(UUID rulesetId, long ordinal, Instant at);

    /** The place of the first test build of the season, after {@code after}, that no open market has at {@code at}. */
    @Query("select min(v.rulesetOrdinal) from PatchVariant v where v.rulesetId=:rulesetId and v.id<>:variantId "
            + "and v.seasonId=:seasonId and v.rulesetOrdinal>:after and v.testOpenedOn is not null "
            + "and (v.outAt is null or v.outAt>:at)")
    Optional<Long> firstTestBuildNotOut(UUID rulesetId, UUID variantId, UUID seasonId, long after, Instant at);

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

    /** Puts a variant at {@code ordinal}; the patches from there on move one place back. */
    default void move(PatchVariant variant, long ordinal) {
        makeOrdinalSpace(variant.getRulesetId(), ordinal);
        variant.setRulesetOrdinal(ordinal);
        flush();
    }
}
