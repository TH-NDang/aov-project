package com.wikiaov.community.community.internal.library.domain;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * One game inside a video that follows a player through a match, as its description lists them (ADR-105).
 *
 * @param number which game of the match, as the channel counts them
 * @param seconds where it starts in the video
 * @param pick what the channel wrote after the number, the hero the player picked
 * @param heroId the hero that text names; null when it names none the Wiki publishes
 */
public record VideoGame(
        int number,
        int seconds,
        String pick,
        @Nullable UUID heroId
) {
    public VideoGame withHero(@Nullable UUID hero) {
        return new VideoGame(number, seconds, pick, hero);
    }
}
