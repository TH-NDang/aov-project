package com.wikiaov.media.internal.provenance.application;

import com.wikiaov.access.CurrentActor;
import com.wikiaov.media.internal.application.SourceInput;
import com.wikiaov.media.internal.application.response.MediaCreditResult;
import com.wikiaov.media.internal.asset.application.MediaAssetAccess;
import com.wikiaov.media.internal.provenance.persistence.entity.MediaProvenance;
import com.wikiaov.media.internal.shared.application.MediaWritePolicy;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.PlatformErrorCode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gives many images one credit. An image that already says where it came from and only lacks its owner keeps its own
 * source and gets the owner; the others get the whole source.
 */
@Service
public class CreditMediaAssets {
    private final MediaAssetAccess assets;
    private final MediaSourceRecords sources;
    private final CurrentActor actors;

    CreditMediaAssets(MediaAssetAccess assets, MediaSourceRecords sources, CurrentActor actors) {
        this.assets = assets;
        this.sources = sources;
        this.actors = actors;
    }

    /** An image with the version its editor saw; a source describes that version only. */
    public record Image(
            UUID assetId,
            UUID versionId
    ) {
    }

    @PreAuthorize(MediaWritePolicy.CAN_WRITE_MEDIA)
    @Transactional
    public MediaCreditResult execute(List<Image> images, SourceInput source) {
        if (source.ownerName() == null) {
            throw new ApiException(PlatformErrorCode.INVALID_REQUEST, "A credit names the owner of the images.");
        }

        var actor = actors.require();
        List<UUID> saved = new ArrayList<>();
        List<UUID> changed = new ArrayList<>();
        // Always locked in the same order, so two editors crediting overlapping groups cannot block each other.
        for (var image : images.stream().distinct().sorted(Comparator.comparing(Image::assetId)).toList()) {
            var asset = assets.requireAsset(image.assetId());
            if (!asset.isActive() || !image.versionId().equals(asset.getCurrentVersionId())) {
                changed.add(image.assetId());
                continue;
            }
            sources.add(actor, image.assetId(), image.versionId(), ownSource(image)
                    .map(own -> completed(own, source)).orElse(source));
            saved.add(image.assetId());
        }

        return new MediaCreditResult(saved, changed);
    }

    /** What the image says of itself: a verified source without an owner, of its version or else of the whole asset. */
    private Optional<MediaProvenance> ownSource(Image image) {
        var records = sources.of(image.assetId());
        boolean specific = records.stream().anyMatch(record -> image.versionId().equals(record.getAssetVersionId()));

        return records.stream()
                .filter(record -> specific
                        ? image.versionId().equals(record.getAssetVersionId())
                        : record.getAssetVersionId() == null)
                .filter(record -> !record.isUnverified() && !record.getSourceLabel().isBlank()
                        && (record.getOwnerName() == null || record.getOwnerName().isBlank()))
                .findFirst();
    }

    private static SourceInput completed(MediaProvenance own, SourceInput source) {
        return new SourceInput(own.getSourceType(), own.getSourceLabel(), own.getSourceUrl(), own.getObservedAt(),
                own.getNote(), source.ownerName(),
                own.getContactUrl() == null ? source.contactUrl() : own.getContactUrl(), null, source.ownerPageId(),
                own.getRelatedPageId() == null ? source.relatedPageId() : own.getRelatedPageId());
    }
}
