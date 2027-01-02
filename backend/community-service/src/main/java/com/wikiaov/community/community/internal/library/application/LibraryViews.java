package com.wikiaov.community.community.internal.library.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.community.internal.library.domain.ChannelScope;
import com.wikiaov.community.community.internal.library.domain.LibraryCategory;
import com.wikiaov.community.community.internal.library.domain.LibraryStatus;
import com.wikiaov.community.community.internal.library.domain.PlayerMatch;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.library.domain.VideoGame;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What readers and editors get of the video library (03, ADR-047). */
public final class LibraryViews {
    private LibraryViews() {
    }

    /**
     * A video the Wiki shows; {@code id} is its YouTube id. {@code games} are the games it follows a player through,
     * with where each starts and the hero played in it; empty for every other kind of video. {@code playerView} marks a
     * video that follows a player; {@code playerMatch} names the player and the recorded match once they are certain, and
     * {@code versions} are the videos in which other channels follow the same player through that match (ADR-109).
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record LibraryVideo(
            String id,
            VideoForm form,
            LibraryCategory category,
            String title,
            Instant publishedAt,
            @Nullable Integer durationSeconds,
            @Nullable Long viewCount,
            List<UUID> heroIds,
            List<VideoGame> games,
            LibraryChannel channel,
            boolean playerView,
            @Nullable PlayerMatch playerMatch,
            List<VideoVersion> versions
    ) {
        public LibraryVideo {
            heroIds = List.copyOf(heroIds);
            games = List.copyOf(games);
            versions = List.copyOf(versions);
        }
    }

    /** The video of another channel that follows the same player through the same match. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record VideoVersion(
            String id,
            VideoForm form,
            String title,
            Instant publishedAt,
            @Nullable Integer durationSeconds,
            List<UUID> heroIds,
            List<VideoGame> games,
            LibraryChannel channel
    ) {
        public VideoVersion {
            heroIds = List.copyOf(heroIds);
            games = List.copyOf(games);
        }
    }

    /**
     * A channel the library reads; {@code pageCode} names its published Stream page, when it has one, and
     * {@code locale} is the language it speaks.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record LibraryChannel(
            String id,
            String title,
            @Nullable String handle,
            @Nullable String avatarUrl,
            @Nullable String pageCode,
            String url,
            String locale
    ) {
    }

    /** The start of the library: its channels, the newest Shorts, and the newest long videos of each category. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Overview(
            List<LibraryChannel> channels,
            long shortCount,
            List<LibraryVideo> shorts,
            List<CategoryRow> categories
    ) {
        public Overview {
            channels = List.copyOf(channels);
            shorts = List.copyOf(shorts);
            categories = List.copyOf(categories);
        }
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record CategoryRow(
            LibraryCategory category,
            long total,
            List<LibraryVideo> videos
    ) {
        public CategoryRow {
            videos = List.copyOf(videos);
        }
    }

    /** A video as editors see it, whatever its status. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record AdminVideo(
            UUID id,
            long version,
            String youtubeId,
            VideoForm form,
            LibraryCategory category,
            boolean categoryByEditor,
            List<UUID> heroIds,
            boolean heroesByEditor,
            LibraryStatus status,
            String title,
            Instant publishedAt,
            @Nullable Integer durationSeconds,
            @Nullable Long viewCount,
            @Nullable Instant goneAt,
            UUID channelId,
            String channelTitle,
            Instant createdAt,
            boolean playerView,
            @Nullable PlayerMatch playerMatch,
            boolean matchByEditor
    ) {
        public AdminVideo {
            heroIds = List.copyOf(heroIds);
        }
    }

    /** A channel with how far reading it got and how many of its videos are in each state. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record AdminChannel(
            UUID id,
            long version,
            String channelId,
            String title,
            @Nullable String handle,
            @Nullable String avatarUrl,
            @Nullable UUID pageId,
            String locale,
            boolean enabled,
            boolean autoPublish,
            ChannelScope scope,
            boolean videosDone,
            boolean shortsDone,
            @Nullable Instant checkedAt,
            @Nullable String lastError,
            ChannelCounts counts
    ) {
    }

    /** Videos and Shorts the Wiki shows, recordings of broadcasts, and those editors hid or have not published yet. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ChannelCounts(
            long videos,
            long shorts,
            long lives,
            long hidden,
            long drafts
    ) {
    }

    /** What one reading of a channel did; {@code error} says why it stopped early. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record SyncReport(
            String channelId,
            int added,
            int pages,
            @Nullable String error
    ) {
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record BulkResult(
            int changed
    ) {
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record RetagResult(
            int read,
            int changed
    ) {
    }
}
