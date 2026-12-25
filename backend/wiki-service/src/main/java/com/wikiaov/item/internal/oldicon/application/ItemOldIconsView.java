package com.wikiaov.item.internal.oldicon.application;

import com.wikiaov.media.MediaAssetReference;
import java.util.List;
import java.util.UUID;

/** The icons items had before the ones in play (ADR-085). */
public record ItemOldIconsView(
        List<OldLook> items
) {
    /**
     * @param itemId an item with a published version
     * @param images one icon or more that can be shown, in the order they were added
     */
    public record OldLook(
            UUID itemId,
            List<MediaAssetReference> images
    ) {
    }

    /** What an editor manages: the pictures of one item, also one that can no longer be shown. */
    public record Admin(
            List<UUID> assetIds
    ) {
    }
}
