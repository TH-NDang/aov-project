package com.wikiaov.community.community.internal.collections.persistence;

import com.wikiaov.community.community.internal.collections.domain.ItemKind;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** One thing in a collection: a post by its id, or a video or picture by its link. */
@Entity
@Table(schema = "community", name = "collection_item")
public class CollectionItem {
    @Id
    private UUID id;
    private UUID collectionId;
    @Enumerated(EnumType.STRING)
    private ItemKind kind;
    private @Nullable UUID postId;
    private @Nullable String url;
    private @Nullable String caption;
    private int position;
    private Instant addedAt;

    protected CollectionItem() {
    }

    public static CollectionItem ofPost(UUID collectionId, UUID postId, int position) {
        var row = at(collectionId, ItemKind.POST, position);
        row.postId = postId;
        return row;
    }

    public static CollectionItem ofLink(UUID collectionId, ItemKind kind, String url, @Nullable String caption,
            int position) {
        var row = at(collectionId, kind, position);
        row.url = url;
        row.caption = caption;
        return row;
    }

    private static CollectionItem at(UUID collectionId, ItemKind kind, int position) {
        var row = new CollectionItem();
        row.id = UUID.randomUUID();
        row.collectionId = collectionId;
        row.kind = kind;
        row.position = position;
        row.addedAt = Instant.now();
        return row;
    }

    public UUID getId() {
        return id;
    }

    public UUID getCollectionId() {
        return collectionId;
    }

    public ItemKind getKind() {
        return kind;
    }

    public @Nullable UUID getPostId() {
        return postId;
    }

    public @Nullable String getUrl() {
        return url;
    }

    public @Nullable String getCaption() {
        return caption;
    }

    public int getPosition() {
        return position;
    }

    public Instant getAddedAt() {
        return addedAt;
    }

    public void caption(@Nullable String words) {
        this.caption = words;
    }

    public void moveTo(int newPosition) {
        this.position = newPosition;
    }
}
