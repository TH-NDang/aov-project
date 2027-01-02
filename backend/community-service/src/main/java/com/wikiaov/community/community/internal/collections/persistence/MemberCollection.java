package com.wikiaov.community.community.internal.collections.persistence;

import com.wikiaov.community.community.internal.collections.domain.CollectionStatus;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What a member gathered under one title on their page (ADR-107). */
@Entity
@Table(schema = "community", name = "collection")
public class MemberCollection {
    @Id
    private UUID id;
    @Version
    private long version;
    private String actor;
    private String title;
    private @Nullable String description;
    @Enumerated(EnumType.STRING)
    private CollectionStatus status;
    private Instant createdAt;
    /** When the collection or what it holds last changed; lists go by it. */
    private Instant updatedAt;

    protected MemberCollection() {
    }

    public static MemberCollection start(String actor, String title, @Nullable String description, boolean open) {
        var row = new MemberCollection();
        row.id = UUID.randomUUID();
        row.actor = actor;
        row.createdAt = Instant.now();
        row.status = CollectionStatus.PRIVATE;
        row.describe(title, description, open);
        return row;
    }

    public UUID getId() {
        return id;
    }

    public long getVersion() {
        return version;
    }

    public String getActor() {
        return actor;
    }

    public String getTitle() {
        return title;
    }

    public @Nullable String getDescription() {
        return description;
    }

    public CollectionStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    /** All it says in words, for who reviews a report. */
    public String words() {
        return description == null ? title : title + "\n" + description;
    }

    /** Gives it another title, description or audience; what moderation hid stays hidden. */
    public void describe(String newTitle, @Nullable String newDescription, boolean open) {
        this.title = newTitle;
        this.description = newDescription;
        if (status != CollectionStatus.HIDDEN) {
            this.status = open ? CollectionStatus.PUBLIC : CollectionStatus.PRIVATE;
        }
        touch();
    }

    /** Notes that what it holds changed. */
    public void touch() {
        this.updatedAt = Instant.now();
    }

    public void hide() {
        this.status = CollectionStatus.HIDDEN;
    }
}
