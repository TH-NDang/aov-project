package com.wikiaov.media.internal.deletion.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.internal.application.MediaErrorCode;
import com.wikiaov.media.internal.application.response.MediaAssetDetails;
import com.wikiaov.media.internal.asset.application.MediaAssetAccess;
import com.wikiaov.media.internal.asset.persistence.MediaAssetVersionRepository;
import com.wikiaov.media.internal.asset.persistence.entity.MediaAssetVersion;
import com.wikiaov.media.internal.query.application.MediaAssetViews;
import com.wikiaov.media.internal.query.application.MediaUrls;
import com.wikiaov.media.internal.shared.application.MediaWritePolicy;
import com.wikiaov.media.internal.upload.persistence.MediaUploadSessionRepository;
import com.wikiaov.platform.ApiException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The database side of deleting one stored version: short transactions around the storage and CDN calls. A BLOCKED
 * version is the checkpoint, so a retry after a failed call deletes and purges the same key and URL again.
 */
@Service
public class MediaVersionDeletionRecords {
    private final MediaAssetAccess assets;
    private final MediaAssetVersionRepository versions;
    private final MediaUploadSessionRepository uploads;
    private final MediaUrls urls;
    private final MediaAssetViews views;
    private final AuditLog audit;
    private final Clock clock;

    MediaVersionDeletionRecords(MediaAssetAccess assets, MediaAssetVersionRepository versions,
            MediaUploadSessionRepository uploads, MediaUrls urls, MediaAssetViews views, AuditLog audit,
            Clock clock) {
        this.assets = assets;
        this.versions = versions;
        this.uploads = uploads;
        this.urls = urls;
        this.views = views;
        this.audit = audit;
        this.clock = clock;
    }

    public record Work(
            List<String> keys,
            List<String> urls
    ) {
    }

    /**
     * Withdraws the version and returns what to delete. Once withdrawn, a retry needs no fresh {@code expectedVersion}:
     * withdrawing moved the asset's lock on, and deleting the same bytes again changes nothing.
     */
    @Transactional
    public Work prepare(UUID assetId, UUID versionId, long expectedVersion, String reason, Actor actor) {
        var asset = assets.requireAsset(assetId);
        var version = require(assetId, versionId);
        if (!version.isBlocked()) {
            if (asset.getLifecycleState() == MediaAssetState.BLOCKED) {
                throw new ApiException(MediaErrorCode.MEDIA_ASSET_NOT_ACTIVE,
                        "The whole image is being deleted; check that deletion instead.",
                        Map.of("state", asset.getLifecycleState().name()));
            }
            MediaWritePolicy.checkExpectedVersion(asset, expectedVersion);
            if (versionId.equals(asset.getCurrentVersionId())) {
                throw new ApiException(MediaErrorCode.MEDIA_VERSION_CURRENT,
                        "This version is the one the image shows. Activate another version before deleting it.");
            }
            version.block();
            asset.versionWithdrawn(version, clock.instant());
            versions.save(version);
            var saved = assets.flush(asset);
            audit.record(new AuditEntry(actor, "MEDIA_VERSION_DELETION_REQUESTED", MediaWritePolicy.AUDIT_AGGREGATE,
                    assetId, null, expectedVersion, saved.getLockVersion(), reason,
                    MediaWritePolicy.metadata("versionId", versionId.toString(), "versionNo",
                            version.getVersionNo())));
        }

        var keys = new ArrayList<String>();
        keys.add(version.getObjectKey());
        uploads.findByAssetId(assetId).stream()
                .filter(session -> versionId.equals(session.getVersionId()))
                .forEach(session -> keys.add(session.getObjectKey()));
        return new Work(keys.stream().distinct().toList(), List.of(urls.publicUrl(version)));
    }

    @Transactional
    public MediaAssetDetails finish(UUID assetId, UUID versionId, Actor actor) {
        var asset = assets.requireAsset(assetId);
        require(assetId, versionId);
        audit.record(new AuditEntry(actor, "MEDIA_VERSION_DELETION_COMPLETED", MediaWritePolicy.AUDIT_AGGREGATE,
                assetId, null, null, null, null, MediaWritePolicy.metadata("versionId", versionId.toString())));
        return views.details(asset);
    }

    private MediaAssetVersion require(UUID assetId, UUID versionId) {
        return versions.findById(versionId)
                .filter(candidate -> candidate.getAssetId().equals(assetId))
                .orElseThrow(() -> new ApiException(MediaErrorCode.MEDIA_VERSION_NOT_FOUND,
                        "Version " + versionId + " does not exist for this asset."));
    }
}
