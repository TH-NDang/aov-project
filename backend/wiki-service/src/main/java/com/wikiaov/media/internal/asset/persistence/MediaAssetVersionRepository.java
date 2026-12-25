package com.wikiaov.media.internal.asset.persistence;

import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.internal.asset.persistence.entity.MediaAssetVersion;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data repository for asset versions. Only the declared methods exist; Spring Data implements them.
 */
public interface MediaAssetVersionRepository extends Repository<MediaAssetVersion, UUID> {

    Optional<MediaAssetVersion> findById(UUID id);

    MediaAssetVersion save(MediaAssetVersion version);

    List<MediaAssetVersion> findByAssetIdOrderByVersionNoDesc(UUID assetId);

    List<MediaAssetVersion> findByAssetIdInOrderByVersionNoDesc(Collection<UUID> assetIds);

    List<MediaAssetVersion> findByIdIn(Collection<UUID> ids);

    Optional<MediaAssetVersion> findByAssetIdAndSha256(UUID assetId, String sha256);

    /**
     * Stored versions per semantic type; assets whose bytes were deleted and versions deleted one by one (BLOCKED) no
     * longer count (ADR-030 section 9).
     */
    @Query("""
            select a.semanticType as semanticType, count(v) as files, coalesce(sum(v.sizeBytes), 0) as bytes
            from MediaAssetVersion v join MediaAsset a on a.id = v.assetId
            where a.deletedAt is null
              and v.state <> com.wikiaov.media.internal.domain.model.MediaVersionState.BLOCKED
            group by a.semanticType
            """)
    List<SemanticTotal> totalsBySemanticType();

    /** Versions created per UTC month since {@code from}, including those whose bytes were deleted later. */
    @Query(value = """
            SELECT to_char(date_trunc('month', created_at AT TIME ZONE 'UTC'), 'YYYY-MM') AS month,
                   count(*) AS files, coalesce(sum(size_bytes), 0) AS bytes
            FROM media.media_asset_version
            WHERE created_at >= :from
            GROUP BY 1
            """, nativeQuery = true)
    List<MonthTotal> totalsByMonth(@Param("from") Instant from);

    /** Which of {@code sha256s} are bytes of a version that still has its bytes. */
    @Query("""
            select distinct v.sha256 from MediaAssetVersion v join MediaAsset a on a.id = v.assetId
            where a.deletedAt is null and v.sha256 in :sha256s
              and v.state <> com.wikiaov.media.internal.domain.model.MediaVersionState.BLOCKED
            """)
    List<String> findStoredSha256In(@Param("sha256s") Collection<String> sha256s);

    /**
     * Versions whose copies are missing or were made at other widths than {@code widths} (ADR-055): pictures shown now
     * first, then the newest. A video has no copies. A version waits after a failure until {@code triedBefore}, and for
     * good after {@code maxFailures} failures.
     */
    @Query("""
            select v.id from MediaAssetVersion v join MediaAsset a on a.id = v.assetId
            where a.deletedAt is null
              and a.lifecycleState <> com.wikiaov.media.MediaAssetState.BLOCKED
              and v.state <> com.wikiaov.media.internal.domain.model.MediaVersionState.BLOCKED
              and v.mimeType not like 'video/%'
              and (v.copyWidths is null or v.copyWidths <> :widths)
              and v.copyFailures < :maxFailures
              and (v.copyTriedAt is null or v.copyTriedAt < :triedBefore)
            order by case when a.currentVersionId = v.id then 0 else 1 end, v.createdAt desc, v.id
            """)
    List<UUID> findNeedingCopies(@Param("widths") String widths, @Param("maxFailures") int maxFailures,
            @Param("triedBefore") Instant triedBefore, Limit limit);

    /** Whether the version still has its bytes: neither it nor its asset is deleted or being deleted. */
    @Query("""
            select case when count(v) > 0 then true else false end
            from MediaAssetVersion v join MediaAsset a on a.id = v.assetId
            where v.id = :id and a.deletedAt is null
              and a.lifecycleState <> com.wikiaov.media.MediaAssetState.BLOCKED
              and v.state <> com.wikiaov.media.internal.domain.model.MediaVersionState.BLOCKED
            """)
    boolean isStored(@Param("id") UUID id);

    /** How far the copies at {@code widths} are, over the versions that still have their bytes (ADR-055). */
    @Query("""
            select count(v) as versions,
                   coalesce(sum(case when v.copyWidths = :widths then 1 else 0 end), 0) as done,
                   coalesce(sum(case when v.copyFailures >= :maxFailures
                       and (v.copyWidths is null or v.copyWidths <> :widths) then 1 else 0 end), 0) as failed,
                   coalesce(sum(case when v.copyWidths is null then 0 else 1 end), 0) as withCopies,
                   coalesce(sum(v.copyBytes), 0) as bytes
            from MediaAssetVersion v join MediaAsset a on a.id = v.assetId
            where a.deletedAt is null
              and a.lifecycleState <> com.wikiaov.media.MediaAssetState.BLOCKED
              and v.state <> com.wikiaov.media.internal.domain.model.MediaVersionState.BLOCKED
              and v.mimeType not like 'video/%'
            """)
    CopyTotals copyTotals(@Param("widths") String widths, @Param("maxFailures") int maxFailures);

    /** Records the copies made; native so the row's lock version stays and no concurrent edit of the row fails. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            UPDATE media.media_asset_version
            SET copy_widths = :widths, copy_bytes = :bytes, copy_tried_at = NULL, copy_failures = 0
            WHERE id = :id
            """, nativeQuery = true)
    int recordCopies(@Param("id") UUID id, @Param("widths") String widths, @Param("bytes") long bytes);

    /** Records a failed attempt to make the copies; native for the same reason as {@link #recordCopies}. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            UPDATE media.media_asset_version
            SET copy_tried_at = :now, copy_failures = copy_failures + 1
            WHERE id = :id
            """, nativeQuery = true)
    int recordCopyFailure(@Param("id") UUID id, @Param("now") Instant now);

    interface CopyTotals {
        long getVersions();

        long getDone();

        long getFailed();

        long getWithCopies();

        long getBytes();
    }

    interface SemanticTotal {
        MediaSemanticType getSemanticType();

        long getFiles();

        long getBytes();
    }

    interface MonthTotal {
        String getMonth();

        long getFiles();

        long getBytes();
    }
}
