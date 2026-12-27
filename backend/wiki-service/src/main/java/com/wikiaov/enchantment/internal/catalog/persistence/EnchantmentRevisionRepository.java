package com.wikiaov.enchantment.internal.catalog.persistence;

import com.wikiaov.enchantment.internal.catalog.persistence.entity.EnchantmentRevision;
import com.wikiaov.patch.PublishedRevision;
import com.wikiaov.platform.RevisionState;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface EnchantmentRevisionRepository extends JpaRepository<EnchantmentRevision, UUID> {
    List<EnchantmentRevision> findByOwnerIdOrderByRevisionNoDesc(UUID ownerId);

    List<EnchantmentRevision> findByOwnerIdInAndState(Collection<UUID> ownerIds, RevisionState state);

    List<EnchantmentRevision> findByStateNot(RevisionState state);

    List<EnchantmentRevision> findByRulesetIdAndState(UUID rulesetId, RevisionState state);

    /**
     * The published revisions a patch's changes are read from: those of the patch, the snapshots its records point at,
     * and the later corrections and translations of those snapshots.
     */
    @Query("""
            select r from EnchantmentRevision r where r.rulesetId = :rulesetId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            and (r.effectiveFromPatchVariantId = :variantId or exists (
                select f.id from EnchantmentPatchChange f, EnchantmentRevision t where f.patchVariantId = :variantId
                and t.id = f.toRevisionId and t.ownerId = r.ownerId and (r.id = t.id or (r.revisionNo > t.revisionNo
                    and r.effectiveFromPatchVariantId = t.effectiveFromPatchVariantId))))
            """)
    List<EnchantmentRevision> publishedForChanges(UUID rulesetId, UUID variantId);

    /** Every published revision of every enchantment, for the translation coverage. */
    @Query("""
            select r.ownerId as ownerId, e.code as code, r.id as revisionId, r.rulesetId as rulesetId,
            r.effectiveFromPatchVariantId as effectiveFromPatchVariantId, r.publishedAt as publishedAt,
            r.publicationSequence as publicationSequence
            from EnchantmentRevision r, EnchantmentIdentity e
            where e.id = r.ownerId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            """)
    List<PublishedRevision> publishedRevisions();
}
