package com.wikiaov.media.internal.provenance.application;

import com.wikiaov.access.CurrentActor;
import com.wikiaov.media.internal.application.MediaErrorCode;
import com.wikiaov.media.internal.application.SourceInput;
import com.wikiaov.media.internal.application.response.MediaAssetDetails;
import com.wikiaov.media.internal.asset.application.MediaAssetAccess;
import com.wikiaov.media.internal.asset.persistence.MediaAssetVersionRepository;
import com.wikiaov.media.internal.query.application.MediaAssetViews;
import com.wikiaov.media.internal.shared.application.MediaWritePolicy;
import com.wikiaov.platform.ApiException;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Adds attribution without replacing bytes or changing references in published content. */
@Service
public class AddMediaSource {
    private final MediaAssetAccess assets;
    private final MediaAssetVersionRepository versions;
    private final MediaSourceRecords sources;
    private final MediaAssetViews views;
    private final CurrentActor actors;

    AddMediaSource(MediaAssetAccess assets, MediaAssetVersionRepository versions, MediaSourceRecords sources,
            MediaAssetViews views, CurrentActor actors) {
        this.assets = assets;
        this.versions = versions;
        this.sources = sources;
        this.views = views;
        this.actors = actors;
    }

    @PreAuthorize(MediaWritePolicy.CAN_WRITE_MEDIA)
    @Transactional
    public MediaAssetDetails execute(UUID assetId, UUID versionId, SourceInput source) {
        var actor = actors.require();
        var asset = assets.requireActiveAsset(assetId);
        versions.findById(versionId).filter(version -> assetId.equals(version.getAssetId()))
                .orElseThrow(() -> new ApiException(MediaErrorCode.MEDIA_VERSION_NOT_FOUND,
                        "Media version does not exist."));
        sources.add(actor, assetId, versionId, source);

        return views.details(asset);
    }
}
