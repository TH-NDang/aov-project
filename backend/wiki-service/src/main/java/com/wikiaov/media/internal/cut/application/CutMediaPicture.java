package com.wikiaov.media.internal.cut.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.media.internal.application.MediaErrorCode;
import com.wikiaov.media.internal.application.SourceInput;
import com.wikiaov.media.internal.application.response.MediaAssetDetails;
import com.wikiaov.media.internal.asset.application.MediaAssetAccess;
import com.wikiaov.media.internal.asset.persistence.MediaAssetVersionRepository;
import com.wikiaov.media.internal.asset.persistence.entity.MediaAsset;
import com.wikiaov.media.internal.asset.persistence.entity.MediaAssetVersion;
import com.wikiaov.media.internal.cut.domain.PictureCut;
import com.wikiaov.media.internal.domain.model.MediaObjectKeys;
import com.wikiaov.media.internal.ingestion.application.MediaIngestion;
import com.wikiaov.media.internal.ingestion.domain.image.InvalidMediaException;
import com.wikiaov.media.internal.owner.application.MediaOwners;
import com.wikiaov.media.internal.provenance.persistence.MediaProvenanceRepository;
import com.wikiaov.media.internal.provenance.persistence.entity.MediaProvenance;
import com.wikiaov.media.internal.query.application.MediaAssetViews;
import com.wikiaov.media.internal.query.application.MediaUrls;
import com.wikiaov.media.internal.shared.application.MediaWritePolicy;
import com.wikiaov.media.internal.storage.application.port.ObjectStorage;
import com.wikiaov.media.internal.upload.application.port.ResizedCopies;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.ApiFieldError;
import com.wikiaov.platform.PlatformErrorCode;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Makes a new version of a picture by cutting a frame out of another picture on the server, e.g. a skin portrait
 * framed on the face from the skin's cover, and serves it right away. The new version lands next to the old ones, so
 * the previous framing can be activated again; owners that bind the asset show the new bytes without a new revision.
 */
@Service
public class CutMediaPicture {

    private static final Logger log = LoggerFactory.getLogger(CutMediaPicture.class);

    private final ObjectStorage storage;
    private final MediaIngestion ingestion;
    private final MediaAssetAccess assets;
    private final MediaAssetVersionRepository versions;
    private final MediaProvenanceRepository provenance;
    private final MediaOwners owners;
    private final MediaAssetViews views;
    private final MediaUrls urls;
    private final ResizedCopies copies;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final TransactionTemplate transaction;
    private final Clock clock;

    CutMediaPicture(ObjectStorage storage, MediaIngestion ingestion, MediaAssetAccess assets,
            MediaAssetVersionRepository versions, MediaProvenanceRepository provenance, MediaOwners owners,
            MediaAssetViews views, MediaUrls urls, ResizedCopies copies, CurrentActor actors, AuditLog audit,
            TransactionTemplate transaction, Clock clock) {
        this.storage = storage;
        this.ingestion = ingestion;
        this.assets = assets;
        this.versions = versions;
        this.provenance = provenance;
        this.owners = owners;
        this.views = views;
        this.urls = urls;
        this.copies = copies;
        this.actors = actors;
        this.audit = audit;
        this.transaction = transaction;
        this.clock = clock;
    }

    /**
     * @param assetId         the picture that gets the new version
     * @param expectedVersion the {@code version} of that asset the editor looked at
     * @param fromAssetId     the picture to cut from, possibly the same asset
     * @param fromVersionId   the exact version to cut from, so the frame matches the pixels the editor saw
     * @param source          recorded on the new version; without it the version is marked as needing a source
     */
    public record Command(
            UUID assetId,
            long expectedVersion,
            UUID fromAssetId,
            UUID fromVersionId,
            PictureCut.Frame frame,
            int width,
            int height,
            PictureCut.Finish finish,
            @Nullable SourceInput source
    ) {
    }

    private record Source(
            String objectKey,
            long versionNo
    ) {
    }

    @PreAuthorize(MediaWritePolicy.CAN_WRITE_MEDIA)
    public MediaAssetDetails execute(Command command) {
        Actor actor = actors.require();
        if (!command.frame().hasShapeOf(command.width(), command.height())) {
            throw invalidFrame("Must have the shape of the result, " + command.width() + " x " + command.height()
                    + ".");
        }

        Source source = transaction.execute(status -> {
            MediaAsset target = assets.requireActiveAsset(command.assetId());
            MediaWritePolicy.checkExpectedVersion(target, command.expectedVersion());
            return readSource(command);
        });
        byte[] bytes = cut(source.objectKey(), command);

        String key = MediaObjectKeys.incoming(UUID.randomUUID());
        storage.put(key, new ByteArrayInputStream(bytes), bytes.length, "image/png");
        MediaIngestion.Outcome outcome;
        try {
            outcome = ingestion.ingest(command.assetId(), key, actor, "CUT",
                    (version, duplicate) -> record(command, source, version, duplicate, actor));
        } catch (InvalidMediaException ex) {
            throw MediaWritePolicy.invalidMedia(ex);
        } finally {
            deleteQuietly(key);
        }

        if (!outcome.duplicate()) {
            copies.warm(urls.publicUrl(outcome.version()));
        }
        return transaction.execute(status -> views.details(assets.requireAsset(command.assetId())));
    }

    private Source readSource(Command command) {
        MediaAssetVersion from = versions.findById(command.fromVersionId())
                .filter(candidate -> candidate.getAssetId().equals(command.fromAssetId()))
                .orElseThrow(() -> new ApiException(MediaErrorCode.MEDIA_VERSION_NOT_FOUND,
                        "Version " + command.fromVersionId() + " does not exist for the picture to cut from."));
        assets.requireAsset(command.fromAssetId());
        if (!from.isReady()) {
            throw new ApiException(MediaErrorCode.MEDIA_VERSION_NOT_READY,
                    "Only a READY version can be cut from.");
        }
        if (!command.frame().fitsIn(from.getWidth(), from.getHeight())) {
            throw invalidFrame("Must lie inside the " + from.getWidth() + " x " + from.getHeight() + " picture.");
        }
        return new Source(from.getObjectKey(), from.getVersionNo());
    }

    private byte[] cut(String objectKey, Command command) {
        try (InputStream content = storage.open(objectKey)) {
            return PictureCut.cut(content, command.frame(), command.width(), command.height(), command.finish());
        } catch (InvalidMediaException ex) {
            throw MediaWritePolicy.invalidMedia(ex);
        } catch (IOException ex) {
            throw new ApiException(MediaErrorCode.STORAGE_UNAVAILABLE, "Object storage is temporarily unavailable.",
                    ex);
        }
    }

    /** Runs in the transaction that stores the version: source, audit, then the switch to the new framing. */
    private void record(Command command, Source source, MediaAssetVersion version, boolean duplicate, Actor actor) {
        if (!duplicate) {
            provenance.save(command.source() != null
                    ? owners.attach(command.source()).toProvenance(command.assetId(), version.getId(), clock.instant())
                    : MediaProvenance.unverified(UUID.randomUUID(), command.assetId(), version.getId(), null,
                            clock.instant()));
        }
        PictureCut.Frame frame = command.frame();
        audit.record(new AuditEntry(actor, "MEDIA_VERSION_CUT", MediaWritePolicy.AUDIT_AGGREGATE, command.assetId(),
                null, null, null, null, MediaWritePolicy.metadata("versionId", version.getId().toString(),
                        "fromAssetId", command.fromAssetId().toString(), "fromVersionId",
                        command.fromVersionId().toString(), "fromVersionNo", source.versionNo(), "frame",
                        frame.left() + "," + frame.top() + "," + frame.width() + "x" + frame.height(), "size",
                        command.width() + "x" + command.height(), "finish", command.finish().name(),
                        "duplicate", duplicate)));

        MediaAsset asset = assets.requireActiveAsset(command.assetId());
        if (!version.getId().equals(asset.getCurrentVersionId())) {
            String previous = asset.getCurrentVersionId() == null ? null : asset.getCurrentVersionId().toString();
            asset.activate(version, clock.instant());
            audit.record(new AuditEntry(actor, "MEDIA_VERSION_ACTIVATED", MediaWritePolicy.AUDIT_AGGREGATE,
                    command.assetId(), null, null, null, null, MediaWritePolicy.metadata("versionId",
                            version.getId().toString(), "previousVersionId", previous, "origin", "CUT")));
        }
    }

    private static ApiException invalidFrame(String message) {
        return new ApiException(PlatformErrorCode.INVALID_REQUEST, "The frame cannot be cut.",
                List.of(new ApiFieldError("frame", "INVALID", message)));
    }

    private void deleteQuietly(String key) {
        try {
            storage.delete(key);
        } catch (RuntimeException ex) {
            log.warn("Could not delete the cut picture {}: {}", key, ex.getMessage());
        }
    }
}
