package com.wikiaov.media.internal.provenance.persistence;

import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.internal.domain.model.ProvenanceSourceType;
import com.wikiaov.media.internal.provenance.persistence.entity.MediaProvenance;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/**
 * Spring Data repository for provenance records. Only the declared methods exist; Spring Data implements them.
 */
public interface MediaProvenanceRepository extends Repository<MediaProvenance, UUID> {

    MediaProvenance save(MediaProvenance provenance);

    void flush();

    List<MediaProvenance> findByAssetIdOrderByCreatedAtAscIdAsc(UUID assetId);

    List<MediaProvenance> findByAssetIdInOrderByCreatedAtAscIdAsc(Collection<UUID> assetIds);

    /**
     * Owner catalog changes (ADR-017) are the only rewrites of a source. Native updates, because the source columns
     * are read-only in the entity mapping.
     */
    @Modifying(flushAutomatically = true)
    @Query(value = "update media.media_provenance set owner_name = :name where owner_id = :ownerId", nativeQuery = true)
    int renameOwner(UUID ownerId, String name);

    /** Replaces the contact only where it is still the owner's previous one, keeping contacts given per source. */
    @Modifying(flushAutomatically = true)
    @Query(value = """
            update media.media_provenance set contact_url = cast(:contactUrl as varchar)
            where owner_id = :ownerId and contact_url is not distinct from cast(:previous as varchar)
            """, nativeQuery = true)
    int replaceOwnerContact(UUID ownerId, @Nullable String previous, @Nullable String contactUrl);

    @Modifying(flushAutomatically = true)
    @Query(value = """
            update media.media_provenance set owner_id = :targetId, owner_name = :name
            where owner_id = :sourceId
            """, nativeQuery = true)
    int moveOwner(UUID sourceId, UUID targetId, String name);

    interface RecordedSource {
        ProvenanceSourceType getType();

        String getLabel();

        String getOwnerName();

        long getImages();
    }

    /**
     * The complete sources recorded so far, those last given to an image of {@code semanticType} first. Links differ
     * from image to image, so they are left out.
     */
    @Query("""
            select p.sourceType as type, p.sourceLabel as label, p.ownerName as ownerName,
                count(distinct p.assetId) as images
            from MediaProvenance p, MediaAsset a
            where a.id = p.assetId and a.deletedAt is null and p.unverified = false
              and trim(p.sourceLabel) <> '' and p.ownerName is not null and trim(p.ownerName) <> ''
            group by p.sourceType, p.sourceLabel, p.ownerName
            order by max(case when a.semanticType = :semanticType then p.createdAt end) desc nulls last,
                max(p.createdAt) desc
            """)
    List<RecordedSource> findRecorded(@Nullable MediaSemanticType semanticType, Pageable page);
}
