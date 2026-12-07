package com.wikiaov.community.community.internal.livechat.application;

import java.time.Duration;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * How the chat beside a live broadcast runs (ADR-046).
 *
 * @param youtubeApiKey
 *            the YouTube Data API key that reads the broadcasts' own chats, else the channel viewer's key; either way
 *            it draws on the site's one Google project, as YouTube allows one project per app. Without one the YouTube
 *            chat is off and a room opens while the site shows its broadcast.
 * @param youtubeApiUrl
 *            base URL of the Data API
 * @param youtubeDailyUnits
 *            Data API units the chat spends at most per day (Pacific); reading a chat once costs five
 * @param youtubeInterval
 *            the least time between two readings of one broadcast's chat; YouTube may ask for more
 * @param recent
 *            messages of each source a viewer gets on arrival
 * @param maxListeners
 *            viewers following rooms at once, in all rooms
 * @param maxRelays
 *            broadcasts whose YouTube chat is read at once
 * @param heartbeat
 *            how often a quiet stream of events says it is alive, so proxies keep it open
 * @param streamTimeout
 *            how long one stream of events lasts; browsers open the next by themselves
 * @param minGap
 *            the least time between two messages of one account
 * @param perMinute
 *            messages one account may write in a minute, in all rooms
 * @param repeatWindow
 *            how long the same message may not be written again by the same account
 * @param translationBatch
 *            messages translated in one call
 * @param translationEvery
 *            how often new messages of a room are translated for the viewers who asked
 * @param translationsPerHour
 *            messages of one room translated into one language per hour at most
 */
@ConfigurationProperties("community.live-chat")
public record LiveChatSettings(
        @Nullable String youtubeApiKey,
        String youtubeApiUrl,
        int youtubeDailyUnits,
        Duration youtubeInterval,
        int recent,
        int maxListeners,
        int maxRelays,
        Duration heartbeat,
        Duration streamTimeout,
        Duration minGap,
        int perMinute,
        Duration repeatWindow,
        int translationBatch,
        Duration translationEvery,
        int translationsPerHour
) {
    public LiveChatSettings {
        youtubeApiKey = youtubeApiKey == null || youtubeApiKey.isBlank() ? null : youtubeApiKey.strip();
        if (youtubeApiUrl == null || youtubeApiUrl.isBlank()) {
            throw new IllegalArgumentException("The live chat needs the URL of the YouTube Data API.");
        }
        if (youtubeDailyUnits < 0 || recent < 1 || recent > 200 || maxListeners < 1 || maxRelays < 0
                || perMinute < 1 || translationBatch < 1 || translationBatch > 100 || translationsPerHour < 0) {
            throw new IllegalArgumentException("Live chat limits must be positive and fit their ranges.");
        }
        for (var duration : new Duration[] {youtubeInterval, heartbeat, streamTimeout, minGap, repeatWindow,
                translationEvery}) {
            if (duration == null || duration.isNegative()) {
                throw new IllegalArgumentException("Live chat durations must not be negative.");
            }
        }
    }

    public boolean youtube() {
        return youtubeApiKey != null;
    }

    /** Never prints the key, so a log of the settings does not leak it. */
    @Override
    public String toString() {
        return "LiveChatSettings[youtube=" + youtube() + ", youtubeApiUrl=" + youtubeApiUrl + ", youtubeDailyUnits="
                + youtubeDailyUnits + ", youtubeInterval=" + youtubeInterval + ", recent=" + recent
                + ", maxListeners=" + maxListeners + ", maxRelays=" + maxRelays + "]";
    }
}
