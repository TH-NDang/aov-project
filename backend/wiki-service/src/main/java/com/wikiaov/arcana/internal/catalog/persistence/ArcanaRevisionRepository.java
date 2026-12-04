package com.wikiaov.arcana.internal.catalog.persistence;

import com.wikiaov.arcana.internal.catalog.persistence.entity.ArcanaRevision;
import com.wikiaov.platform.RevisionState;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ArcanaRevisionRepository extends JpaRepository<ArcanaRevision, UUID> {
    List<ArcanaRevision> findByOwnerIdOrderByRevisionNoDesc(UUID ownerId);

    List<ArcanaRevision> findByOwnerIdInAndState(Collection<UUID> ownerIds, RevisionState state);

    List<ArcanaRevision> findByStateNot(RevisionState state);

    List<ArcanaRevision> findByRulesetIdAndState(UUID rulesetId, RevisionState state);

    @Query("""
            select r from ArcanaRevision r where r.rulesetId = :rulesetId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            and (r.effectiveFromPatchVariantId = :variantId or exists (
                select f.id from ArcanaPatchChange f where f.patchVariantId = :variantId and f.toRevisionId = r.id))
            """)
    List<ArcanaRevision> publishedForChanges(UUID rulesetId, UUID variantId);

    /** One published revision of an entry, with the entry's code. */
    interface PublishedRevision {
        UUID getOwnerId();

        String getCode();

        UUID getRevisionId();

        Instant getPublishedAt();

        long getPublicationSequence();
    }

    /** Every published revision of every arcana, for the translation coverage. */
    @Query("""
            select r.ownerId as ownerId, e.code as code, r.id as revisionId, r.publishedAt as publishedAt,
            r.publicationSequence as publicationSequence
            from ArcanaRevision r, ArcanaIdentity e
            where e.id = r.ownerId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            """)
    List<PublishedRevision> publishedRevisions();
}
