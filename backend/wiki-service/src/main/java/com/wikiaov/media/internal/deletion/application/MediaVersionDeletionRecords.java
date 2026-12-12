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
import com.wikiaov.media.internal.copies.application.SizedCopyFiles;
import com.wikiaov.media.internal.query.application.MediaAssetViews;
import com.wikiaov.media.internal.query.application.MediaUrls;
import com.wikiaov.media.internal.shared.application.MediaWritePolicy;
import com.wikiaov.media.internal.upload.persistence.MediaUploadSessionRepository;
import com.wikiaov.platform.ApiException;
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
    private final SizedCopyFiles copyFiles;
    private final MediaAssetViews views;
    private final AuditLog audit;

    MediaVersionDeletionRecords(MediaAssetAccess assets, MediaAssetVersionRepository versions,
            MediaUploadSessionRepository uploads, MediaUrls urls, SizedCopyFiles copyFiles, MediaAssetViews views,
            AuditLog audit) {
        this.assets = assets;
        this.versions = versions;
        this.uploads = uploads;
        this.urls = urls;
        this.copyFiles = copyFiles;
        this.views = views;
        this.audit = audit;
    }

    public record Work(
            List<String> keys,
            List<String> urls
    ) {
    }

    /**
     * Withdraws the version and returns what to delete. Like other changes to one version, withdrawing leaves the
     * asset's lock as it is. Once withdrawn, a retry skips {@code expectedVersion}: deleting the same bytes again
     * changes nothing, whatever happened to the asset in between.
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
            versions.save(version);
            audit.record(new AuditEntry(actor, "MEDIA_VERSION_DELETION_REQUESTED", MediaWritePolicy.AUDIT_AGGREGATE,
                    assetId, null, expectedVersion, expectedVersion, reason,
                    MediaWritePolicy.metadata("versionId", versionId.toString(), "versionNo",
                            version.getVersionNo())));
        }

        var keys = new ArrayList<String>();
        keys.add(version.getObjectKey());
        keys.addAll(copyFiles.keys(version));
        uploads.findByAssetId(assetId).stream()
                .filter(session -> versionId.equals(session.getVersionId()))
                .forEach(session -> keys.add(session.getObjectKey()));
        var publicUrls = new ArrayList<String>();
        publicUrls.add(urls.publicUrl(version));
        publicUrls.addAll(copyFiles.publicUrls(version));
        return new Work(keys.stream().distinct().toList(), List.copyOf(publicUrls));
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
