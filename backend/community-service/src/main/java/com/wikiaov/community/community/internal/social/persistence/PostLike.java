package com.wikiaov.community.community.internal.social.persistence;

import com.wikiaov.community.community.internal.domain.Reaction;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Read model for likes; rows are written by {@link PostLikeRepository#like} so repeats never fail. */
@Entity
@Table(schema = "community", name = "post_like")
public class PostLike {
    @Id
    private UUID id;
    private UUID postId;
    private String actor;
    @Enumerated(EnumType.STRING)
    private Reaction reaction;
    private Instant createdAt;

    protected PostLike() {
    }

    public UUID getId() {
        return id;
    }

    public UUID getPostId() {
        return postId;
    }

    public String getActor() {
        return actor;
    }

    public Reaction getReaction() {
        return reaction;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
