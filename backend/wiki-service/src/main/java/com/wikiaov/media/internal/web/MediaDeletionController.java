package com.wikiaov.media.internal.web;

import com.wikiaov.media.internal.application.response.MediaAssetDetails;
import com.wikiaov.media.internal.application.response.MediaDeletionView;
import com.wikiaov.media.internal.deletion.application.DeleteMediaAsset;
import com.wikiaov.media.internal.deletion.application.DeleteMediaVersion;
import com.wikiaov.media.internal.web.request.DeleteMediaRequest;
import com.wikiaov.media.internal.web.request.DeleteVersionRequest;
import com.wikiaov.platform.ApiPaths;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/media/assets")
class MediaDeletionController implements MediaDeletionApi {
    private final DeleteMediaAsset deletion;
    private final DeleteMediaVersion versionDeletion;

    MediaDeletionController(DeleteMediaAsset deletion, DeleteMediaVersion versionDeletion) {
        this.deletion = deletion;
        this.versionDeletion = versionDeletion;
    }

    @Override
    @PostMapping(path = "/{assetId}/delete", version = "1")
    public MediaDeletionView delete(@PathVariable UUID assetId, @RequestBody DeleteMediaRequest request) {
        return deletion.execute(assetId, request.expectedVersion(), request.reason(), request.deletesHistory());
    }

    @Override
    @GetMapping(path = "/{assetId}/deletion", version = "1")
    public MediaDeletionView status(@PathVariable UUID assetId) {
        return deletion.status(assetId);
    }

    @Override
    @PostMapping(path = "/{assetId}/versions/{versionId}/delete", version = "1")
    public MediaAssetDetails deleteVersion(@PathVariable UUID assetId, @PathVariable UUID versionId,
            @RequestBody DeleteVersionRequest request) {
        return versionDeletion.execute(assetId, versionId, request.expectedVersion(), request.reason());
    }
}
