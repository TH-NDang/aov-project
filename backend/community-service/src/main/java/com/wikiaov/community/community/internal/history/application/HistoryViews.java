package com.wikiaov.community.community.internal.history.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** An account's history as it reads it (ADR-093). */
public final class HistoryViews {
    private HistoryViews() {
    }

    /** One post or one video the account saw; exactly one of {@code post} and {@code video} is present. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record SeenItem(
            Instant seenAt,
            @Nullable FeedPost post,
            @Nullable FeedVideo video
    ) {
    }

    /**
     * How far the account watched a video: {@code second} is where it left it, {@code leftAt} when it left a broadcast
     * that was on, {@code done} whether it once saw it to the end.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record WatchedVideo(
            String id,
            int second,
            @Nullable Instant leftAt,
            boolean done,
            Instant seenAt
    ) {
    }

    public record WatchedVideos(
            List<WatchedVideo> items
    ) {
        public WatchedVideos {
            items = List.copyOf(items);
        }
    }
}
