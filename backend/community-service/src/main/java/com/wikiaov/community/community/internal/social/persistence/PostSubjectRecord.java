package com.wikiaov.community.community.internal.social.persistence;

import com.wikiaov.community.community.internal.domain.PostSubject;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/**
 * One subject of a post, at its place in the post's list. The rows of a post are rewritten under the post's lock, so
 * they carry no version of their own.
 */
@Entity
@Table(schema = "community", name = "post_subject")
public class PostSubjectRecord {
    @Id
    private UUID id;
    private UUID postId;
    @Enumerated(EnumType.STRING)
    private PostSubject.Kind kind;
    private UUID entityId;
    @Enumerated(EnumType.STRING)
    private PostSubject.Origin origin;
    private short position;

    protected PostSubjectRecord() {
    }

    public static PostSubjectRecord of(UUID postId, PostSubject subject, PostSubject.Origin origin, int position) {
        var row = new PostSubjectRecord();
        row.id = UUID.randomUUID();
        row.postId = postId;
        row.kind = subject.kind();
        row.entityId = subject.id();
        row.origin = origin;
        row.position = (short) position;
        return row;
    }

    /** Moves the subject to another place in the post's list; who chose it stays. */
    public void moveTo(int place) {
        this.position = (short) place;
    }

    public PostSubject subject() {
        return new PostSubject(kind, entityId);
    }

    public UUID getId() {
        return id;
    }

    public UUID getPostId() {
        return postId;
    }

    public PostSubject.Kind getKind() {
        return kind;
    }

    public UUID getEntityId() {
        return entityId;
    }

    public PostSubject.Origin getOrigin() {
        return origin;
    }

    public short getPosition() {
        return position;
    }
}
