package com.wikiaov.community.community.internal.library.domain;

import java.time.Duration;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/**
 * Which uploads of a creator's channel are worth an editor's look (ADR-057): a tip that names one or two heroes, short
 * enough to teach rather than to show a whole game, and recent enough to fit the game as it is played now. Everything
 * else of the channel is kept hidden, so reading the channel again does not bring it back.
 */
public final class CreatorPick {
    /** The longest tip; a longer upload is a whole game played with comments. */
    public static final int LONGEST_SECONDS = 25 * 60;
    /** Tips older than this are about a game that has changed too much. */
    public static final Duration NEWEST = Duration.ofDays(2 * 365);
    /** A title naming more heroes is a list ("top 5 heroes") rather than a tip on one. */
    public static final int MOST_HEROES = 2;

    private CreatorPick() {
    }

    public static boolean picked(String title, int heroes, VideoForm form, @Nullable Integer durationSeconds,
            Instant publishedAt, Instant now) {
        if (form == VideoForm.LIVE || heroes < 1 || heroes > MOST_HEROES) {
            return false;
        }
        if (publishedAt.isBefore(now.minus(NEWEST))) {
            return false;
        }
        if (form == VideoForm.VIDEO && durationSeconds != null && durationSeconds > LONGEST_SECONDS) {
            return false;
        }
        return TitleReading.tip(title);
    }
}
