package com.wikiaov.community.community.internal.history.persistence;

import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.history.domain.HistoryKind;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

/** A post or video an account saw. Rows are added by {@link HistoryEntryRepository#see}, so two tabs never collide. */
@Entity
@Table(schema = "community", name = "history_entry")
public class HistoryEntry {
    @Id
    private UUID id;
    private String actor;
    @Enumerated(EnumType.STRING)
    private HistoryKind kind;
    /** The post's id, or the video's YouTube id. */
    private String subject;
    private Instant seenAt;
    private @Nullable Integer second;
    private @Nullable Instant leftAt;
    private boolean done;
    /** What the video's line shows, as it was when it was last watched: the feed lets go of older videos. */
    @JdbcTypeCode(SqlTypes.JSON)
    private @Nullable FeedVideo video;

    protected HistoryEntry() {
    }

    public UUID getId() {
        return id;
    }

    public String getActor() {
        return actor;
    }

    public HistoryKind getKind() {
        return kind;
    }

    public String getSubject() {
        return subject;
    }

    public Instant getSeenAt() {
        return seenAt;
    }

    public @Nullable Integer getSecond() {
        return second;
    }

    public @Nullable Instant getLeftAt() {
        return leftAt;
    }

    public boolean getDone() {
        return done;
    }

    public @Nullable FeedVideo getVideo() {
        return video;
    }

    /** Notes how far the video was watched; one seen to its end stays so when it is opened again. */
    public void watched(FeedVideo shown, int at, @Nullable Instant left, boolean toItsEnd) {
        this.video = shown;
        this.second = at;
        this.leftAt = left;
        this.done = done || toItsEnd;
    }
}
