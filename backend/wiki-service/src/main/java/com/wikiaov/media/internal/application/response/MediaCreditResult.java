package com.wikiaov.media.internal.application.response;

import java.util.List;
import java.util.UUID;

/**
 * @param saved   the images that now carry the credit
 * @param changed the images left alone, because they show another version by now or are no longer active
 */
public record MediaCreditResult(
        List<UUID> saved,
        List<UUID> changed
) {
}
