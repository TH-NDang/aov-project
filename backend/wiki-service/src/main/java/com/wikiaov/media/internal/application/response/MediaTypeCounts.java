package com.wikiaov.media.internal.application.response;

import com.wikiaov.media.MediaSemanticType;
import java.util.Map;

/** How many images there are of each kind, and how many of those still lack a complete credit. */
public record MediaTypeCounts(
        Map<MediaSemanticType, Count> types
) {

    public record Count(
            long total,
            long needsCredit
    ) {
    }
}
