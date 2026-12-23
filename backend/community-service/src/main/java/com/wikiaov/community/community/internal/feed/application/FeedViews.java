package com.wikiaov.community.community.internal.feed.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What the feed shows besides posts (03, ADR-073): videos, the pages that posted lately and what is talked about. */
public final class FeedViews {
    private FeedViews() {
    }

    /**
     * A video of an official channel or of a creator; {@code id} is its YouTube id, {@code form} is {@code VIDEO} or
     * {@code SHORT}. {@code subjects} are the heroes its title names, written {@code hero:id} as posts write them.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record FeedVideo(
            String id,
            VideoForm form,
            String title,
            Instant publishedAt,
            @Nullable Integer durationSeconds,
            @Nullable Long viewCount,
            @Nullable Broadcast broadcast,
            List<String> subjects,
            FeedChannel channel
    ) {
        public FeedVideo {
            subjects = List.copyOf(subjects);
        }
    }

    /**
     * Who published a video: the channel, with the page it belongs to on the site. {@code official} marks the channels
     * of the video library, the game's own.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record FeedChannel(
            String id,
            String name,
            @Nullable String avatarUrl,
            String url,
            boolean official,
            @Nullable UUID pageId,
            @Nullable String pageCode
    ) {
    }

    /** A page that posted or uploaded lately, with when it last did. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ActivePage(
            UUID id,
            String code,
            PageContent.Kind kind,
            String name,
            @Nullable String avatarUrl,
            boolean official,
            Instant latestAt
    ) {
    }

    public record ActivePages(
            List<ActivePage> items
    ) {
        public ActivePages {
            items = List.copyOf(items);
        }
    }

    /**
     * A hero several voices named within the last days: {@code voices} counts the channels, pages and members,
     * {@code videos} and {@code posts} what they published.
     */
    public record Topic(
            String subject,
            int voices,
            int videos,
            int posts
    ) {
    }

    public record Topics(
            List<Topic> items
    ) {
        public Topics {
            items = List.copyOf(items);
        }
    }

    public record FeedVideos(
            List<FeedVideo> items
    ) {
        public FeedVideos {
            items = List.copyOf(items);
        }
    }
}
