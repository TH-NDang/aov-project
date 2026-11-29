package com.wikiaov.hero.internal.application.response;

import org.jspecify.annotations.Nullable;

/**
 * The developer's reason of a hero change set in one locale and the version to send with the next change.
 *
 * @param reason  the reason, or {@code null} once it was removed
 * @param version {@code 0} once the reason was removed, as before one was written
 */
public record HeroReasonView(
        String locale,
        @Nullable String reason,
        long version
) {
}
