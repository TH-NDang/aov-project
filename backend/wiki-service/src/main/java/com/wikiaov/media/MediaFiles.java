package com.wikiaov.media;

import java.util.Optional;
import java.util.UUID;

/**
 * The bytes of an image, for the few places that must serve them from the site's own address. Pages show images by their
 * public URL; a page that draws one into WebGL may only read it from its own origin.
 */
public interface MediaFiles {

    /** Reads the current version of an asset from storage, or empty when the asset has nothing to show. */
    Optional<File> read(UUID assetId);

    /**
     * @param versionId version the bytes belong to; its bytes never change
     * @param mimeType  verified MIME type
     */
    record File(
            UUID versionId,
            String mimeType,
            byte[] content
    ) {
    }
}
