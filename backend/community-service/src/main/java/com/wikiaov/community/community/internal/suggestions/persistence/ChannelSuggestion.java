package com.wikiaov.community.community.internal.suggestions.persistence;

import com.wikiaov.community.community.internal.domain.ClaimStatus;
import com.wikiaov.community.community.internal.suggestions.domain.SuggestedPerson;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** A YouTube channel a reader suggests, for a page of the site or for a person who has none yet. */
@Entity
@Table(schema = "community", name = "channel_suggestion")
public class ChannelSuggestion {
    @Id
    private UUID id;
    @Version
    private long version;
    private @Nullable UUID pageId;
    private @Nullable String name;
    @Enumerated(EnumType.STRING)
    private @Nullable SuggestedPerson person;
    private @Nullable String country;
    private String channelKey;
    private String url;
    private @Nullable String note;
    private String actor;
    private String actorName;
    @Enumerated(EnumType.STRING)
    private ClaimStatus status;
    private @Nullable String resolution;
    private @Nullable String reviewedBy;
    private Instant createdAt;

    protected ChannelSuggestion() {
    }

    private ChannelSuggestion(String channelKey, String url, @Nullable String note, String actor, String actorName,
            Instant createdAt) {
        this.id = UUID.randomUUID();
        this.channelKey = channelKey;
        this.url = url;
        this.note = note;
        this.actor = actor;
        this.actorName = actorName;
        this.status = ClaimStatus.PENDING;
        this.createdAt = createdAt;
    }

    /** A channel for a page of the site. */
    public static ChannelSuggestion forPage(UUID pageId, String channelKey, String url, @Nullable String note,
            String actor, String actorName, Instant createdAt) {
        var row = new ChannelSuggestion(channelKey, url, note, actor, actorName, createdAt);
        row.pageId = pageId;
        return row;
    }

    /** A person without a page, with their channel. */
    public static ChannelSuggestion ofPerson(String name, SuggestedPerson person, @Nullable String country,
            String channelKey, String url, @Nullable String note, String actor, String actorName, Instant createdAt) {
        var row = new ChannelSuggestion(channelKey, url, note, actor, actorName, createdAt);
        row.name = name;
        row.person = person;
        row.country = country;
        return row;
    }

    /** Records the answer; {@code answeredPage} is the page that has the channel now, when it was approved. */
    public void answer(ClaimStatus answer, @Nullable String words, String reviewer, @Nullable UUID answeredPage) {
        this.status = answer;
        this.resolution = words;
        this.reviewedBy = reviewer;
        if (answeredPage != null) {
            this.pageId = answeredPage;
        }
    }

    public UUID getId() {
        return id;
    }

    public @Nullable UUID getPageId() {
        return pageId;
    }

    public @Nullable String getName() {
        return name;
    }

    public @Nullable SuggestedPerson getPerson() {
        return person;
    }

    public @Nullable String getCountry() {
        return country;
    }

    public String getChannelKey() {
        return channelKey;
    }

    public String getUrl() {
        return url;
    }

    public @Nullable String getNote() {
        return note;
    }

    public String getActor() {
        return actor;
    }

    public String getActorName() {
        return actorName;
    }

    public ClaimStatus getStatus() {
        return status;
    }

    public @Nullable String getResolution() {
        return resolution;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
