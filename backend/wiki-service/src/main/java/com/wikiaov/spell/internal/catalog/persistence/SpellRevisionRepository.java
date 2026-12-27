package com.wikiaov.spell.internal.catalog.persistence;

import com.wikiaov.patch.PublishedRevision;
import com.wikiaov.platform.RevisionState;
import com.wikiaov.spell.internal.catalog.persistence.entity.SpellRevision;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SpellRevisionRepository extends JpaRepository<SpellRevision, UUID> {
    List<SpellRevision> findByOwnerIdOrderByRevisionNoDesc(UUID ownerId);

    List<SpellRevision> findByOwnerIdInAndState(Collection<UUID> ownerIds, RevisionState state);

    List<SpellRevision> findByStateNot(RevisionState state);

    List<SpellRevision> findByRulesetIdAndState(UUID rulesetId, RevisionState state);

    /**
     * The published revisions a patch's changes are read from: those of the patch, the snapshots its records point at,
     * and the later corrections and translations of those snapshots.
     */
    @Query("""
            select r from SpellRevision r where r.rulesetId = :rulesetId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            and (r.effectiveFromPatchVariantId = :variantId or exists (
                select f.id from SpellPatchChange f, SpellRevision t where f.patchVariantId = :variantId
                and t.id = f.toRevisionId and t.ownerId = r.ownerId and (r.id = t.id or (r.revisionNo > t.revisionNo
                    and r.effectiveFromPatchVariantId = t.effectiveFromPatchVariantId)))
                or exists (select e.id from SpellRemoval e, SpellRevision t where e.patchVariantId = :variantId
                and t.id = e.revisionId and t.ownerId = r.ownerId and (r.id = t.id or (r.revisionNo > t.revisionNo
                    and r.effectiveFromPatchVariantId = t.effectiveFromPatchVariantId))))
            """)
    List<SpellRevision> publishedForChanges(UUID rulesetId, UUID variantId);

    /** Every published revision of every spell, for the translation coverage. */
    @Query("""
            select r.ownerId as ownerId, e.code as code, r.id as revisionId, r.rulesetId as rulesetId,
            r.effectiveFromPatchVariantId as effectiveFromPatchVariantId, r.publishedAt as publishedAt,
            r.publicationSequence as publicationSequence
            from SpellRevision r, SpellIdentity e
            where e.id = r.ownerId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            """)
    List<PublishedRevision> publishedRevisions();
}
