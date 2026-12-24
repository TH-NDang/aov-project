package com.wikiaov.community.tournament.internal.forecasts.domain;

import com.wikiaov.community.tournament.CompetitiveRegion;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A side of a match; a team whose region nobody recorded stands with the others like it. {@code experience} is that of
 * its players as {@link Experience} tells it.
 */
record Contender(
        UUID teamId,
        @Nullable CompetitiveRegion region,
        double experience
) {
}
