package com.wikiaov.community.community.internal.channels.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.wikiaov.community.community.internal.channels.domain.OtherGame;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What readers get of a YouTube channel a page links to (03, ADR-034). */
public final class ChannelViews {
    private ChannelViews() {
    }

    /** Who a channel is, without its uploads. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ChannelCard(
            String id,
            String title,
            @Nullable String handle,
            @Nullable String avatarUrl,
            @Nullable Long subscriberCount
    ) {
    }

    /**
     * A channel with its newest uploads. {@code more} says whether older uploads can be asked for. Counts are absent
     * when the channel hides them or when only its feed could be read.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Channel(
            String id,
            String title,
            @Nullable String handle,
            @Nullable String description,
            @Nullable String avatarUrl,
            @Nullable String bannerUrl,
            @Nullable Long subscriberCount,
            @Nullable Long videoCount,
            String url,
            List<Video> videos,
            boolean more
    ) {
        public Channel {
            videos = List.copyOf(videos);
        }
    }

    /**
     * An upload. {@code durationSeconds}, {@code viewCount} and {@code broadcast} come from the Data API and are absent
     * without it, as does {@code streamed}, which marks a broadcast, on now or ended; {@code shortForm} is known from
     * the feed and from the channel's list of Shorts. {@code otherGame} is read from the title each time, so an answer
     * kept before a word was added tells it as well.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Video(
            String id,
            String title,
            Instant publishedAt,
            @Nullable Integer durationSeconds,
            @Nullable Long viewCount,
            @Nullable Broadcast broadcast,
            boolean shortForm,
            boolean streamed
    ) {
        public Video(String id, String title, Instant publishedAt, @Nullable Integer durationSeconds,
                @Nullable Long viewCount, @Nullable Broadcast broadcast, boolean shortForm) {
            this(id, title, publishedAt, durationSeconds, viewCount, broadcast, shortForm, broadcast != null);
        }

        /** Whether its title names another game than Arena of Valor. */
        @JsonProperty(value = "otherGame", access = JsonProperty.Access.READ_ONLY)
        public boolean otherGame() {
            return OtherGame.named(title);
        }

        /** The same upload with its shape told by the list it stands in. */
        Video as(boolean inShorts, boolean inBroadcasts) {
            return new Video(id, title, publishedAt, durationSeconds, viewCount, broadcast, inShorts, inBroadcasts);
        }
    }

    /**
     * The channel of one page in a list: the link it was read from, and the channel, absent when it cannot be read
     * now or YouTube does not know it.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record PageChannel(
            UUID pageId,
            String url,
            @Nullable Channel channel
    ) {
    }

    /** The channels of a list of pages, in the order the pages were asked for. */
    public record PageChannelList(
            List<PageChannel> items
    ) {
        public PageChannelList {
            items = List.copyOf(items);
        }
    }

    /** A live stream that is on, or one announced for later. */
    public enum Broadcast {
        LIVE,
        UPCOMING
    }

    /**
     * Who published videos and which channels some links name, so an editor can tell the organizer's own broadcast
     * from a re-stream. A video that is private, removed or unknown is left out of {@code videos}; a link that names
     * no channel YouTube has is left out of {@code channels}.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Origins(
            List<VideoOrigin> videos,
            List<ChannelOrigin> channels
    ) {
        public Origins {
            videos = List.copyOf(videos);
            channels = List.copyOf(channels);
        }
    }

    /** A public video and the channel that published it. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record VideoOrigin(
            String id,
            String title,
            String channelId,
            @Nullable String channelTitle
    ) {
    }

    /** The channel a link names, by its id; {@code title} is absent when only the link gave the id. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ChannelOrigin(
            String url,
            String id,
            @Nullable String title
    ) {
    }

    /** Older uploads, newest first; {@code nextPageToken} asks for the ones after them. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record VideoPage(
            List<Video> videos,
            @Nullable String nextPageToken
    ) {
        public VideoPage {
            videos = List.copyOf(videos);
        }
    }
}
