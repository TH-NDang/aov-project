package com.wikiaov.community.community.internal.library.application;

import com.wikiaov.community.community.internal.library.domain.LibraryCategory;
import com.wikiaov.community.community.internal.library.domain.LibraryStatus;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Edits editors make to the video library. */
public final class LibraryCommands {
    private LibraryCommands() {
    }

    /**
     * One video. A field left out stays as it is; a category or heroes set here are kept when titles are read again.
     * {@code automatic} hands both back to the reading of the title, and the match of a player's-view video to the
     * service. {@code unlinked} says the video is not of the player or the match it was linked to, and takes the link
     * away for good.
     */
    public record VideoEdit(
            long expectedVersion,
            @Nullable LibraryCategory category,
            @Nullable List<UUID> heroIds,
            @Nullable LibraryStatus status,
            boolean automatic,
            @Nullable Boolean unlinked
    ) {
    }

    /** The same status or category for several videos at once. */
    public record BulkEdit(
            List<UUID> ids,
            @Nullable LibraryStatus status,
            @Nullable LibraryCategory category
    ) {
    }

    /** Whether a channel is read, and whether its new uploads go on the Wiki at once. */
    public record ChannelEdit(
            boolean enabled,
            boolean autoPublish
    ) {
    }

    /** A channel to read, by any link YouTube gives it. */
    public record NewChannel(
            String url
    ) {
    }

    /** The filters of the editors' list; an absent one keeps every video. */
    public record AdminFilter(
            @Nullable LibraryStatus status,
            @Nullable VideoForm form,
            @Nullable LibraryCategory category,
            @Nullable UUID heroId,
            boolean untagged,
            @Nullable String channel,
            @Nullable String query
    ) {
    }

    /** The filters of the Wiki's list; an absent one keeps every video. */
    public record PublicFilter(
            @Nullable VideoForm form,
            @Nullable LibraryCategory category,
            @Nullable UUID heroId,
            /* With a form as the hero, the hero holding it, whose videos are about every form (ADR-024). */
            @Nullable UUID holderId,
            @Nullable String channel,
            @Nullable String query,
            /* Whom a player's-view video follows, and the recorded match it shows (ADR-111). */
            @Nullable UUID playerId,
            @Nullable UUID seriesId,
            /* The reader's language, whose channel stands for the others that follow a player through the same match. */
            @Nullable String locale
    ) {
        /** The published videos of one hero, of every channel's language. */
        public static PublicFilter ofHero(@Nullable VideoForm form, UUID heroId) {
            return new PublicFilter(form, null, heroId, null, null, null, null, null, null);
        }

        public static PublicFilter ofForm(VideoForm form) {
            return new PublicFilter(form, null, null, null, null, null, null, null, null);
        }
    }
}
