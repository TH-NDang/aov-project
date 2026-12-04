package com.wikiaov.community.tournament;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Predicate;
import org.jspecify.annotations.Nullable;

/**
 * The uploads of the YouTube channels that broadcast tournaments, read for keeping running tournaments up to date
 * (ADR-049). The tournament module asks; the module that reads YouTube answers, from what it keeps and the Data API.
 * Nothing is read while the Data API is off or today's share of its quota is spent.
 */
public interface BroadcastChannels {
    /** Whether channels can be read at all: the Data API key is set. */
    boolean available();

    /** The YouTube channel links on a profile page, published or not; none for an unknown page. */
    List<String> pageLinks(UUID pageId);

    /** The ids of the channels these links name, in order, without the links that name none. */
    List<Channel> channels(List<String> urls);

    /**
     * The channel's uploads published since {@code since}, newest first, with the details of those whose title
     * {@code wanted} keeps. {@code complete} is false when the list stops short of {@code since}, because the quota ran
     * out or YouTube did not answer; {@code error} then says why.
     */
    Uploads uploads(String channelId, Instant since, Predicate<String> wanted);

    record Channel(
            String id,
            String title
    ) {
    }

    record Uploads(
            List<Broadcast> videos,
            boolean complete,
            @Nullable String error
    ) {
        public Uploads {
            videos = List.copyOf(videos);
        }
    }

    /**
     * One upload. {@code startedAt} is when a stream began, or is due to begin; {@code state} says whether it is on,
     * announced or over (a plain video is over).
     */
    record Broadcast(
            String videoId,
            String channelId,
            String channelTitle,
            String title,
            String description,
            Instant publishedAt,
            @Nullable Instant startedAt,
            @Nullable Integer durationSeconds,
            boolean streamed,
            State state
    ) {
    }

    enum State {
        UPCOMING,
        LIVE,
        DONE
    }
}
