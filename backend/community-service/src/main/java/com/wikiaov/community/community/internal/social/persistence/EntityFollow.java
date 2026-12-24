package com.wikiaov.community.community.internal.social.persistence;

import com.wikiaov.community.community.internal.domain.FollowKind;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Read model for follows of competitions, teams, players, people and heroes; rows are written by the repository. */
@Entity
@Table(schema = "community", name = "entity_follow")
public class EntityFollow {
    @Id
    private UUID id;
    @Enumerated(EnumType.STRING)
    private FollowKind kind;
    private UUID entityId;
    private String actor;
    private Instant createdAt;

    protected EntityFollow() {
    }

    public UUID getId() {
        return id;
    }

    public FollowKind getKind() {
        return kind;
    }

    public UUID getEntityId() {
        return entityId;
    }

    public String getActor() {
        return actor;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
