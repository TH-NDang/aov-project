package com.wikiaov.community.tournament.internal.broadcasts.application;

import java.time.Duration;
import java.time.ZoneId;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * How running tournaments follow their broadcasts (ADR-049).
 *
 * @param enabled
 *            whether tournaments are read in the background; Admin can still read one by hand
 * @param initialDelay
 *            wait after startup before the first run
 * @param refreshEvery
 *            pause between runs
 * @param preferredChannels
 *            channels whose video is the main video of a match wherever they have one (spec 04: the Vietnamese esports
 *            channel)
 * @param preferredZone
 *            the time zone of the hours the preferred channels write in their descriptions
 * @param daysBefore
 *            days before its first day a tournament is read
 * @param daysAfter
 *            days after its last day a tournament is still read, for the videos posted after the matches
 * @param quietAfterEdit
 *            how long after a person saved a draft it is left alone by the background runs
 */
@ConfigurationProperties("community.tournament-updates")
public record BroadcastSettings(
        boolean enabled,
        Duration initialDelay,
        Duration refreshEvery,
        List<String> preferredChannels,
        ZoneId preferredZone,
        int daysBefore,
        int daysAfter,
        Duration quietAfterEdit
) {
    public BroadcastSettings {
        if (initialDelay == null || refreshEvery == null || preferredZone == null || quietAfterEdit == null
                || daysBefore < 0 || daysAfter < 0) {
            throw new IllegalArgumentException("Tournament updates need their delays, a zone and non-negative days.");
        }
        preferredChannels = preferredChannels == null ? List.of() : List.copyOf(preferredChannels);
    }
}
