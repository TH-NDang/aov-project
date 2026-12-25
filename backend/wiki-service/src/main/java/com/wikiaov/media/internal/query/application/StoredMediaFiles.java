package com.wikiaov.media.internal.query.application;

import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaFiles;
import com.wikiaov.media.internal.application.MediaErrorCode;
import com.wikiaov.media.internal.asset.persistence.MediaAssetRepository;
import com.wikiaov.media.internal.asset.persistence.MediaAssetVersionRepository;
import com.wikiaov.media.internal.storage.application.port.ObjectStorage;
import com.wikiaov.platform.ApiException;
import java.io.IOException;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Implements {@link MediaFiles}. Not transactional: storage is read after the short queries are done. */
@Service
class StoredMediaFiles implements MediaFiles {

    private final MediaAssetRepository assets;
    private final MediaAssetVersionRepository versions;
    private final ObjectStorage storage;

    StoredMediaFiles(MediaAssetRepository assets, MediaAssetVersionRepository versions, ObjectStorage storage) {
        this.assets = assets;
        this.versions = versions;
        this.storage = storage;
    }

    @Override
    public Optional<File> read(UUID assetId) {
        return assets.findById(assetId)
                .filter(asset -> asset.getLifecycleState() == MediaAssetState.ACTIVE
                        && asset.getCurrentVersionId() != null)
                .flatMap(asset -> versions.findById(asset.getCurrentVersionId()))
                .map(version -> new File(version.getId(), version.getMimeType(), bytes(version.getObjectKey())));
    }

    private byte[] bytes(String key) {
        try (var content = storage.open(key)) {
            return content.readAllBytes();
        } catch (IOException failed) {
            throw new ApiException(MediaErrorCode.STORAGE_UNAVAILABLE, "The image could not be read.");
        }
    }
}
