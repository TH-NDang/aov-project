package com.wikiaov.community.community.internal.social.persistence;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;

/** How often a post was read on one day; written by {@link PostViewCountRepository#add} alone. */
@Entity
@IdClass(PostViewDay.Key.class)
@Table(schema = "community", name = "post_view_day")
public class PostViewDay {
    @Id
    private UUID postId;
    @Id
    private LocalDate day;
    private long views;

    protected PostViewDay() {
    }

    public UUID getPostId() {
        return postId;
    }

    public LocalDate getDay() {
        return day;
    }

    public long getViews() {
        return views;
    }

    public record Key(
            UUID postId,
            LocalDate day
    ) {
    }
}
