package com.wikiaov.community.community.internal.social.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Read model for follows of members; rows are written by {@link MemberFollowRepository#follow} so repeats never fail. */
@Entity
@Table(schema = "community", name = "member_follow")
public class MemberFollow {
    @Id
    private UUID id;
    private UUID memberId;
    private String actor;
    private Instant createdAt;

    protected MemberFollow() {
    }

    public UUID getId() {
        return id;
    }

    public UUID getMemberId() {
        return memberId;
    }

    public String getActor() {
        return actor;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
