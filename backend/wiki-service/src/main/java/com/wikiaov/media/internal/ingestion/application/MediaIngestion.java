package com.wikiaov.media.internal.ingestion.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.media.internal.application.MediaErrorCode;
import com.wikiaov.media.internal.application.MediaProperties;
import com.wikiaov.media.internal.asset.application.MediaAssetAccess;
import com.wikiaov.media.internal.asset.persistence.MediaAssetVersionRepository;
import com.wikiaov.media.internal.asset.persistence.entity.MediaAsset;
import com.wikiaov.media.internal.asset.persistence.entity.MediaAssetVersion;
import com.wikiaov.media.internal.copies.application.port.SizedCopyRequests;
import com.wikiaov.media.internal.domain.model.MediaObjectKeys;
import com.wikiaov.media.internal.ingestion.domain.image.ImageInspection;
import com.wikiaov.media.internal.ingestion.domain.image.ImageInspector;
import com.wikiaov.media.internal.ingestion.domain.image.ImageLimits;
import com.wikiaov.media.internal.ingestion.domain.image.InvalidMediaException;
import com.wikiaov.media.internal.ingestion.domain.image.InvalidMediaReason;
import com.wikiaov.media.internal.shared.application.MediaWritePolicy;
import com.wikiaov.media.internal.storage.application.port.ObjectStorage;
import com.wikiaov.media.internal.storage.application.port.StoredObject;
import com.wikiaov.platform.ApiException;
import java.io.IOException;
import java.io.InputStream;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Turns an object in the bucket into a READY version (03 section 32, steps 1-7).
 *
 * <p>Object storage calls run outside any database transaction (01 section 19.2). The flow is:
 * stat, inspect the bytes, look for the same bytes on the asset, copy to the immutable {@code assets/} key,
 * then one short transaction that numbers, stores (and, for the first version, activates) the version.
 */
@Component
public class MediaIngestion {

    private static final int MAX_ATTEMPTS = 3;
    private static final Logger log = LoggerFactory.getLogger(MediaIngestion.class);

    private final ObjectStorage storage;
    private final MediaAssetVersionRepository versions;
    private final MediaAssetAccess assetAccess;
    private final AuditLog auditLog;
    private final TransactionTemplate transaction;
    private final ImageLimits limits;
    private final Clock clock;
    private final SizedCopyRequests copies;

    MediaIngestion(ObjectStorage storage, MediaAssetVersionRepository versions, MediaAssetAccess assetAccess,
            AuditLog auditLog, TransactionTemplate transaction, MediaProperties properties, Clock clock,
            SizedCopyRequests copies) {
        this.storage = storage;
        this.versions = versions;
        this.assetAccess = assetAccess;
        this.auditLog = auditLog;
        this.transaction = transaction;
        this.limits = properties.imageLimits();
        this.clock = clock;
        this.copies = copies;
    }

    /** Work that must commit together with the version, e.g. closing the upload session. */
    @FunctionalInterface
    public interface InSameTransaction {

        void run(MediaAssetVersion version, boolean duplicate);
    }

    public record Outcome(
            MediaAsset asset,
            MediaAssetVersion version,
            boolean duplicate
    ) {
    }

    /**
     * @param origin recorded in the audit trail, e.g. {@code UPLOAD} or {@code IMPORT}
     * @throws InvalidMediaException if the bytes break the media policy
     * @throws ApiException          {@code MEDIA_OBJECT_NOT_FOUND}, {@code STORAGE_UNAVAILABLE},
     *                               {@code MEDIA_ASSET_NOT_FOUND}, {@code MEDIA_ASSET_NOT_ACTIVE}
     */
    public Outcome ingest(UUID assetId, String sourceKey, Actor actor, String origin,
            InSameTransaction inSameTransaction) {
        StoredObject object = storage.stat(sourceKey)
                .orElseThrow(() -> new ApiException(MediaErrorCode.MEDIA_OBJECT_NOT_FOUND,
                        "No object has been stored for this upload yet."));
        if (object.sizeBytes() > limits.maxBytes()) {
            throw new InvalidMediaException(InvalidMediaReason.TOO_LARGE,
                    "The file must be at most " + limits.maxBytes() + " bytes.");
        }
        ImageInspection image = inspect(sourceKey);

        Optional<Outcome> existing = transaction.execute(status -> findDuplicate(assetId, image, inSameTransaction));
        if (existing.isPresent()) {
            return existing.get();
        }

        UUID versionId = UUID.randomUUID();
        String targetKey = MediaObjectKeys.asset(assetId, versionId, image.format());
        storage.copy(sourceKey, targetKey, image.format().mimeType(), MediaObjectKeys.IMMUTABLE_CACHE_CONTROL);
        try {
            Outcome stored = store(assetId, versionId, targetKey, image, actor, origin, inSameTransaction);
            copies.requestSoon();
            return stored;
        } catch (DataIntegrityViolationException ex) {
            // A concurrent request stored the same bytes first: return its version.
            deleteQuietly(targetKey);
            return transaction.execute(status -> findDuplicate(assetId, image, inSameTransaction))
                    .orElseThrow(() -> ex);
        } catch (RuntimeException ex) {
            deleteQuietly(targetKey);
            throw ex;
        }
    }

    private ImageInspection inspect(String key) {
        try (InputStream content = storage.open(key)) {
            return ImageInspector.inspect(content, limits);
        } catch (IOException ex) {
            throw new ApiException(MediaErrorCode.STORAGE_UNAVAILABLE, "Object storage is temporarily unavailable.",
                    ex);
        }
    }

    private Optional<Outcome> findDuplicate(UUID assetId, ImageInspection image, InSameTransaction inSameTransaction) {
        MediaAsset asset = assetAccess.requireActiveAsset(assetId);
        if (image.format().isVideo() && !asset.getSemanticType().acceptsVideo()) {
            throw new InvalidMediaException(InvalidMediaReason.UNSUPPORTED_FORMAT,
                    "A " + asset.getSemanticType() + " asset cannot be a video.");
        }
        return versions.findByAssetIdAndSha256(assetId, image.sha256()).map(version -> {
            if (version.isBlocked()) {
                throw new InvalidMediaException(InvalidMediaReason.DELETED,
                        "These bytes were deleted from this image and cannot be added to it again.");
            }
            inSameTransaction.run(version, true);
            return new Outcome(asset, version, true);
        });
    }

    /** Retries when a concurrent upload to the same asset took the version number first. */
    private Outcome store(UUID assetId, UUID versionId, String targetKey, ImageInspection image, Actor actor,
            String origin, InSameTransaction inSameTransaction) {
        for (int attempt = 1;; attempt++) {
            try {
                return transaction.execute(status -> {
                    MediaAsset asset = assetAccess.requireActiveAsset(assetId);
                    Instant now = clock.instant();
                    long versionNo = asset.reserveVersionNo(now);
                    MediaAssetVersion version = versions.save(MediaAssetVersion.ready(versionId, assetId, versionNo,
                            MediaObjectKeys.STORAGE_ALIAS, targetKey, image, MediaWritePolicy.ref(actor), now));
                    auditLog.record(new AuditEntry(actor, "MEDIA_VERSION_CREATED", MediaWritePolicy.AUDIT_AGGREGATE,
                            assetId, null, null, null, null,
                            MediaWritePolicy.metadata("versionId", versionId.toString(),
                                    "versionNo", versionNo, "sha256", image.sha256(), "mimeType",
                                    image.format().mimeType(), "origin", origin)));
                    // The first version is shown right away; later ones wait for an explicit activation.
                    if (!asset.hasCurrentVersion()) {
                        asset.activate(version, now);
                        auditLog.record(new AuditEntry(actor, "MEDIA_VERSION_ACTIVATED",
                                MediaWritePolicy.AUDIT_AGGREGATE, assetId, null, null, null, null,
                                MediaWritePolicy.metadata("versionId", versionId.toString(), "automatic", true)));
                    }
                    inSameTransaction.run(version, false);
                    return new Outcome(asset, version, false);
                });
            } catch (ObjectOptimisticLockingFailureException ex) {
                if (attempt >= MAX_ATTEMPTS) {
                    throw MediaWritePolicy.versionConflict(null);
                }
            }
        }
    }

    private void deleteQuietly(String key) {
        try {
            storage.delete(key);
        } catch (RuntimeException ex) {
            log.warn("Could not delete unused object {}: {}", key, ex.getMessage());
        }
    }
}
