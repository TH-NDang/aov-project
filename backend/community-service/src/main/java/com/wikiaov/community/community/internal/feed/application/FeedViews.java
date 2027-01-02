package com.wikiaov.community.community.internal.feed.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What the feed shows besides posts (03, ADR-073): videos, broadcasts, channels and the pages that posted lately. */
public final class FeedViews {
    private FeedViews() {
    }

    /**
     * A video of an official channel, a creator or a player; {@code id} is its YouTube id, {@code form} is {@code VIDEO} or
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
     * of the video library, the game's own, and those of the other regions' official pages. {@code pageKind} tells a
     * player's channel from a creator's. {@code region} is the two-letter code of the country its page names, absent for
     * a channel of no single region.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record FeedChannel(
            String id,
            String name,
            @Nullable String avatarUrl,
            String url,
            boolean official,
            @Nullable UUID pageId,
            @Nullable String pageCode,
            PageContent.@Nullable Kind pageKind,
            @Nullable String region
    ) {
    }

    /**
     * An official channel that still publishes: how many subscribe, when it last put something out, and its newest long
     * video, which is absent while none was read.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record OfficialChannel(
            FeedChannel channel,
            @Nullable Long subscribers,
            @Nullable Instant latestAt,
            @Nullable FeedVideo newest
    ) {
    }

    public record OfficialChannels(
            List<OfficialChannel> items
    ) {
        public OfficialChannels {
            items = List.copyOf(items);
        }
    }

    /**
     * A broadcast that is on or announced. {@code id} is its YouTube id, absent for one a page announced elsewhere,
     * which is watched on that page. {@code startsAt} is when it began or is due to, {@code viewers} how many watch it
     * now; both are absent when the platform does not say.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record LiveVideo(
            @Nullable String id,
            String title,
            @Nullable Instant startsAt,
            @Nullable Long viewers,
            FeedChannel channel
    ) {
    }

    /**
     * What the channels broadcast: on now with the most watched first, announced with the soonest first, and the
     * recordings of the last days. {@code checkedAt} is when it was read, absent until the first reading is done.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record LiveNow(
            List<LiveVideo> live,
            List<LiveVideo> upcoming,
            List<FeedVideo> ended,
            @Nullable Instant checkedAt
    ) {
        public LiveNow {
            live = List.copyOf(live);
            upcoming = List.copyOf(upcoming);
            ended = List.copyOf(ended);
        }
    }

    /**
     * A page that posted, uploaded or went live lately, with when it last did; {@code region} is the two-letter code of
     * the region it speaks to, null for one of no single region.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ActivePage(
            UUID id,
            String code,
            PageContent.Kind kind,
            String name,
            @Nullable String avatarUrl,
            boolean official,
            @Nullable String region,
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

    public record FeedVideos(
            List<FeedVideo> items
    ) {
        public FeedVideos {
            items = List.copyOf(items);
        }
    }
}
