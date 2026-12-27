package com.wikiaov.community.community.internal.social.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** How often a post was read; a post nobody read has no row. Written by {@link PostViewCountRepository#add} alone. */
@Entity
@Table(schema = "community", name = "post_view_count")
public class PostViewCount {
    @Id
    private UUID postId;
    private long views;

    protected PostViewCount() {
    }

    public UUID getPostId() {
        return postId;
    }

    public long getViews() {
        return views;
    }
}
