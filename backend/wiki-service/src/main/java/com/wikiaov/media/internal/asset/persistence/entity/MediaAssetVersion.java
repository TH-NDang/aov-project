package com.wikiaov.media.internal.asset.persistence.entity;

import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.internal.domain.model.ActorRef;
import com.wikiaov.media.internal.domain.model.MediaVersionState;
import com.wikiaov.media.internal.ingestion.domain.image.ImageInspection;
import com.wikiaov.media.internal.shared.persistence.entity.AssignedIdEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;

/**
 * One validated byte version of an asset (01 section 12.2). Its object key is immutable: the bytes under it are
 * never overwritten, so its public URL can be cached forever.
 */
@Entity
@Table(name = "media_asset_version", schema = "media")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MediaAssetVersion extends AssignedIdEntity {

    @Id
    private UUID id;

    @Column(name = "asset_id", nullable = false, updatable = false)
    private UUID assetId;

    @Column(name = "version_no", nullable = false, updatable = false)
    private long versionNo;

    @Enumerated(EnumType.STRING)
    @Column(name = "state", nullable = false, length = 16)
    private MediaVersionState state;

    @Column(name = "storage_alias", nullable = false, length = 64, updatable = false)
    private String storageAlias;

    @Column(name = "object_key", nullable = false, updatable = false)
    private String objectKey;

    @Column(name = "object_version", updatable = false)
    private @Nullable String objectVersion;

    @Column(name = "sha256", nullable = false, length = 64, updatable = false)
    private String sha256;

    @Column(name = "mime_type", nullable = false, length = 64, updatable = false)
    private String mimeType;

    @Column(name = "width", nullable = false, updatable = false)
    private int width;

    @Column(name = "height", nullable = false, updatable = false)
    private int height;

    @Column(name = "size_bytes", nullable = false, updatable = false)
    private long sizeBytes;

    @Column(name = "activated_at")
    private @Nullable Instant activatedAt;

    @Getter(AccessLevel.NONE)
    @Column(name = "focal_x")
    private @Nullable Double focalX;

    @Getter(AccessLevel.NONE)
    @Column(name = "focal_y")
    private @Nullable Double focalY;

    /** Version that was current when this one was last activated. */
    @Column(name = "supersedes_version_id")
    private @Nullable UUID supersedesVersionId;

    @Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "created_by_issuer", nullable = false, updatable = false)
    private String createdByIssuer;

    @Column(name = "created_by_subject", nullable = false, updatable = false)
    private String createdBySubject;

    /**
     * Widths of the copies made from this version, ascending and comma separated (ADR-055), or {@code null} before
     * any. The copy columns are written only by the repository's copy updates, never through the entity, so a save of
     * an older copy of the row cannot undo them.
     */
    @Column(name = "copy_widths", insertable = false, updatable = false)
    private @Nullable String copyWidths;

    @Column(name = "copy_bytes", insertable = false, updatable = false)
    private long copyBytes;

    @Column(name = "copy_tried_at", insertable = false, updatable = false)
    private @Nullable Instant copyTriedAt;

    @Column(name = "copy_failures", insertable = false, updatable = false)
    private int copyFailures;

    public static MediaAssetVersion ready(UUID id, UUID assetId, long versionNo, String storageAlias,
            String objectKey, ImageInspection image, ActorRef createdBy, Instant now) {
        MediaAssetVersion version = new MediaAssetVersion();
        version.id = id;
        version.assetId = assetId;
        version.versionNo = versionNo;
        version.state = MediaVersionState.READY;
        version.storageAlias = storageAlias;
        version.objectKey = objectKey;
        version.sha256 = image.sha256();
        version.mimeType = image.format().mimeType();
        version.width = image.width();
        version.height = image.height();
        version.sizeBytes = image.sizeBytes();
        version.createdAt = now;
        version.createdByIssuer = createdBy.issuer();
        version.createdBySubject = createdBy.subject();

        return version;
    }

    public MediaAssetReference.@Nullable FocalPoint focalPoint() {
        return focalX == null || focalY == null ? null : new MediaAssetReference.FocalPoint(focalX, focalY);
    }

    public void focusOn(MediaAssetReference.@Nullable FocalPoint point) {
        this.focalX = point == null ? null : point.x();
        this.focalY = point == null ? null : point.y();
    }

    public boolean isReady() {
        return state == MediaVersionState.READY;
    }

    public boolean isBlocked() {
        return state == MediaVersionState.BLOCKED;
    }

    /** Withdraws the version for good before its bytes are deleted: it can never be activated or served again. */
    public void block() {
        state = MediaVersionState.BLOCKED;
    }

    /** Called by {@link MediaAsset#activate}, which checks the invariants. */
    void markActivated(Instant now, @Nullable UUID previousVersionId) {
        activatedAt = now;
        supersedesVersionId = previousVersionId;
    }
}
