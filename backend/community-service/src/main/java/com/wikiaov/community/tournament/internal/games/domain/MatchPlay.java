package com.wikiaov.community.tournament.internal.games.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Series;
import java.time.Duration;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * When a match is being played: from an hour before its scheduled start to twelve hours after it, until a score
 * decides its best-of. Admin and Stream follow a match live in the same window.
 */
public final class MatchPlay {
    static final Duration EARLY = Duration.ofHours(1);
    static final Duration LATE = Duration.ofHours(12);

    private MatchPlay() {
    }

    public static boolean inPlay(@Nullable Series series, Instant now) {
        if (series == null || series.scheduledAt() == null) {
            return false;
        }
        var result = series.result();
        if (result != null && result.scoreA() != null && result.scoreB() != null
                && settles(series.bestOf(), result.scoreA(), result.scoreB())) {
            return false;
        }
        var start = series.scheduledAt();
        return !now.isBefore(start.minus(EARLY)) && !now.isAfter(start.plus(LATE));
    }

    /** Whether a score ends a best-of: an even one is played out, an odd one ends once a team has won most of it. */
    public static boolean settles(@Nullable Integer bestOf, int scoreA, int scoreB) {
        int games = bestOf == null || bestOf < 1 ? 1 : bestOf;
        return games % 2 == 0 ? scoreA + scoreB >= games : Math.max(scoreA, scoreB) >= (games + 1) / 2;
    }
}
