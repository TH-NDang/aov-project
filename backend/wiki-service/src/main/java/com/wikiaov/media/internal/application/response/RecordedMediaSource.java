package com.wikiaov.media.internal.application.response;

import com.wikiaov.media.internal.domain.model.ProvenanceSourceType;

/**
 * A complete source already given to some images, to be given to more.
 *
 * @param images how many images name it
 */
public record RecordedMediaSource(
        ProvenanceSourceType type,
        String label,
        String ownerName,
        long images
) {
}
