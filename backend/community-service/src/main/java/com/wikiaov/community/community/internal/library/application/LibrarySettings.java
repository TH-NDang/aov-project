package com.wikiaov.community.community.internal.library.application;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * How the video library reads its channels (ADR-047).
 *
 * @param enabled
 *            whether channels are read in the background at all; they are never read without the Data API key
 * @param initialDelay
 *            wait after startup before the first run
 * @param refreshEvery
 *            pause between runs
 * @param pagesPerRun
 *            pages of 50 of the back catalogue read per channel and run, until both lists are done
 * @param keepFreeUnits
 *            Data API units the library leaves for readers of channel panels each day
 * @param recentDays
 *            uploads younger than this have their views read again
 * @param factsEvery
 *            how long the views of a recent upload are kept before they are read again
 */
@ConfigurationProperties("community.video-library")
public record LibrarySettings(
        boolean enabled,
        Duration initialDelay,
        Duration refreshEvery,
        int pagesPerRun,
        int keepFreeUnits,
        int recentDays,
        Duration factsEvery
) {
    public LibrarySettings {
        if (initialDelay == null || refreshEvery == null || factsEvery == null || pagesPerRun < 0
                || keepFreeUnits < 0 || recentDays < 0) {
            throw new IllegalArgumentException("The video library needs its delays and non-negative limits.");
        }
    }
}
