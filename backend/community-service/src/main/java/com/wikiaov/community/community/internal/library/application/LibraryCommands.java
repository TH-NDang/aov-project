package com.wikiaov.community.community.internal.library.application;

import com.wikiaov.community.community.internal.library.domain.ChannelKind;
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
     * {@code automatic} hands both back to the reading of the title.
     */
    public record VideoEdit(
            long expectedVersion,
            @Nullable LibraryCategory category,
            @Nullable List<UUID> heroIds,
            @Nullable LibraryStatus status,
            boolean automatic
    ) {
    }

    /** The same status or category for several videos at once. */
    public record BulkEdit(
            List<UUID> ids,
            @Nullable LibraryStatus status,
            @Nullable LibraryCategory category
    ) {
    }

    /**
     * Whether a channel is read, whether its new uploads go on the Wiki at once, and, when given, whether it is an
     * official channel or a creator's (ADR-057).
     */
    public record ChannelEdit(
            boolean enabled,
            boolean autoPublish,
            @Nullable ChannelKind kind
    ) {
    }

    /**
     * A channel to read, by any link YouTube gives it; official unless named a creator's. A creator's channel starts
     * with its tips waiting for an editor.
     */
    public record NewChannel(
            String url,
            @Nullable ChannelKind kind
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
            @Nullable ChannelKind kind,
            @Nullable String query
    ) {
    }

    /**
     * The filters of the Wiki's list; an absent one keeps every video, except the kind of channel: without a kind or a
     * channel the list holds the official channels only (ADR-057).
     */
    public record PublicFilter(
            @Nullable VideoForm form,
            @Nullable LibraryCategory category,
            @Nullable UUID heroId,
            /* With a form as the hero, the hero holding it, whose videos are about every form (ADR-024). */
            @Nullable UUID holderId,
            @Nullable String channel,
            @Nullable ChannelKind kind,
            @Nullable String query
    ) {
    }
}
