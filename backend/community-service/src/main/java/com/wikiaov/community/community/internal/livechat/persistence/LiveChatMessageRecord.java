package com.wikiaov.community.community.internal.livechat.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A message of the site's own chat room (ADR-046). */
@Entity
@Table(schema = "community", name = "live_chat_message")
public class LiveChatMessageRecord {
    @Id
    private UUID id;
    private String room;
    private String actor;
    private String authorName;
    private String body;
    private Instant createdAt;
    private @Nullable Instant hiddenAt;
    private @Nullable String hiddenBy;

    public UUID getId() {
        return id;
    }

    public void setId(UUID value) {
        this.id = value;
    }

    public String getRoom() {
        return room;
    }

    public void setRoom(String value) {
        this.room = value;
    }

    public String getActor() {
        return actor;
    }

    public void setActor(String value) {
        this.actor = value;
    }

    public String getAuthorName() {
        return authorName;
    }

    public void setAuthorName(String value) {
        this.authorName = value;
    }

    public String getBody() {
        return body;
    }

    public void setBody(String value) {
        this.body = value;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant value) {
        this.createdAt = value;
    }

    public @Nullable Instant getHiddenAt() {
        return hiddenAt;
    }

    public void setHiddenAt(@Nullable Instant value) {
        this.hiddenAt = value;
    }

    public @Nullable String getHiddenBy() {
        return hiddenBy;
    }

    public void setHiddenBy(@Nullable String value) {
        this.hiddenBy = value;
    }
}
