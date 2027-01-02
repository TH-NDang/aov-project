package com.wikiaov.community.community.internal.collections.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.MemberCard;
import com.wikiaov.community.community.internal.collections.domain.CollectionStatus;
import com.wikiaov.community.community.internal.collections.domain.ItemKind;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Members' collections as readers get them (ADR-107). */
public final class CollectionViews {
    private CollectionViews() {
    }

    /** How many items of each kind a collection has on show. */
    public record ItemCounts(
            long posts,
            long videos,
            long images
    ) {
    }

    /** One of the first items, as a cover draws it: a picture, a video by its link, or the first words of a post. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record CoverTile(
            ItemKind kind,
            @Nullable String imageUrl,
            @Nullable String videoUrl,
            @Nullable String words
    ) {
    }

    /**
     * A collection with its cover, drawn from its first items. {@code own} says whether the reader owns it, and
     * {@code owner} is the member it belongs to.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record CollectionView(
            UUID id,
            long version,
            String title,
            @Nullable String description,
            CollectionStatus status,
            boolean own,
            MemberCard owner,
            ItemCounts counts,
            List<CoverTile> cover,
            Instant createdAt,
            Instant updatedAt
    ) {
        public CollectionView {
            cover = List.copyOf(cover);
        }
    }

    /**
     * One item. {@code kind} is what it is to its reader, so a post with a video is a VIDEO; {@code post} is there for a
     * post and {@code url} for a linked video or picture, never both.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ItemView(
            UUID id,
            ItemKind kind,
            @Nullable FeedPost post,
            @Nullable String url,
            @Nullable String caption,
            Instant addedAt
    ) {
    }

    /** One of the reader's own collections to put something in; {@code holds} says whether it has the post asked about. */
    public record CollectionChoice(
            UUID id,
            String title,
            CollectionStatus status,
            long items,
            boolean holds
    ) {
    }

    public record CollectionChoices(
            List<CollectionChoice> items
    ) {
        public CollectionChoices {
            items = List.copyOf(items);
        }
    }
}
