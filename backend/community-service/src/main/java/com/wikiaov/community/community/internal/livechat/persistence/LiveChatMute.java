package com.wikiaov.community.community.internal.livechat.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/** An account that may not write in the chat rooms until a time (ADR-046). */
@Entity
@Table(schema = "community", name = "live_chat_mute")
public class LiveChatMute {
    @Id
    private String actor;
    private Instant mutedUntil;
    private @Nullable String reason;
    private Instant createdAt;
    private String createdBy;

    public String getActor() {
        return actor;
    }

    public void setActor(String value) {
        this.actor = value;
    }

    public Instant getMutedUntil() {
        return mutedUntil;
    }

    public void setMutedUntil(Instant value) {
        this.mutedUntil = value;
    }

    public @Nullable String getReason() {
        return reason;
    }

    public void setReason(@Nullable String value) {
        this.reason = value;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant value) {
        this.createdAt = value;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(String value) {
        this.createdBy = value;
    }
}
