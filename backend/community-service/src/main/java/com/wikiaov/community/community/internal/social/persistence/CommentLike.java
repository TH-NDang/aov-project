package com.wikiaov.community.community.internal.social.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Read model for likes of comments; rows are written by {@link CommentLikeRepository#like} so repeats never fail. */
@Entity
@Table(schema = "community", name = "comment_like")
public class CommentLike {
    @Id
    private UUID id;
    private UUID commentId;
    private String actor;
    private Instant createdAt;

    protected CommentLike() {
    }

    public UUID getId() {
        return id;
    }

    public UUID getCommentId() {
        return commentId;
    }

    public String getActor() {
        return actor;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
