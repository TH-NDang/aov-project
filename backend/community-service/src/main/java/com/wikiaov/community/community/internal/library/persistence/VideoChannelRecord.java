package com.wikiaov.community.community.internal.library.persistence;

import com.wikiaov.community.community.internal.library.domain.ChannelKind;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Persistable;

/**
 * A YouTube channel the library reads, official or a creator's (ADR-047, ADR-057), and where reading its back catalogue
 * stopped.
 */
@Entity
@Table(schema = "community", name = "video_channel")
public class VideoChannelRecord implements Persistable<UUID> {
    @Id
    private UUID id;
    @Version
    private long version;
    private String channelId;
    private UUID pageId;
    private String title;
    private String handle;
    private String avatarUrl;
    private String locale;
    @Enumerated(EnumType.STRING)
    private ChannelKind kind = ChannelKind.OFFICIAL;
    private boolean enabled;
    private boolean autoPublish;
    private int displayOrder;
    private String videosPageToken;
    private boolean videosDone;
    private String shortsPageToken;
    private boolean shortsDone;
    private Instant factsCheckedAt;
    private Instant checkedAt;
    private String lastError;
    private Instant createdAt;
    private Instant updatedAt;

    /** Whether the row exists, so saving a new one inserts it without reading first. */
    @Transient
    private boolean stored;

    protected VideoChannelRecord() {
    }

    public VideoChannelRecord(UUID id) {
        this.id = id;
    }

    @Override
    public UUID getId() {
        return id;
    }

    @Override
    public boolean isNew() {
        return !stored;
    }

    @PostLoad
    @PostPersist
    void markStored() {
        stored = true;
    }

    public long getVersion() {
        return version;
    }

    public String getChannelId() {
        return channelId;
    }

    public void setChannelId(String value) {
        channelId = value;
    }

    public UUID getPageId() {
        return pageId;
    }

    public void setPageId(UUID value) {
        pageId = value;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String value) {
        title = value;
    }

    public String getHandle() {
        return handle;
    }

    public void setHandle(String value) {
        handle = value;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    public void setAvatarUrl(String value) {
        avatarUrl = value;
    }

    public String getLocale() {
        return locale;
    }

    public void setLocale(String value) {
        locale = value;
    }

    public ChannelKind getKind() {
        return kind;
    }

    public void setKind(ChannelKind value) {
        kind = value;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean value) {
        enabled = value;
    }

    public boolean isAutoPublish() {
        return autoPublish;
    }

    public void setAutoPublish(boolean value) {
        autoPublish = value;
    }

    public int getDisplayOrder() {
        return displayOrder;
    }

    public void setDisplayOrder(int value) {
        displayOrder = value;
    }

    public String getVideosPageToken() {
        return videosPageToken;
    }

    public void setVideosPageToken(String value) {
        videosPageToken = value;
    }

    public boolean isVideosDone() {
        return videosDone;
    }

    public void setVideosDone(boolean value) {
        videosDone = value;
    }

    public String getShortsPageToken() {
        return shortsPageToken;
    }

    public void setShortsPageToken(String value) {
        shortsPageToken = value;
    }

    public boolean isShortsDone() {
        return shortsDone;
    }

    public void setShortsDone(boolean value) {
        shortsDone = value;
    }

    public Instant getFactsCheckedAt() {
        return factsCheckedAt;
    }

    public void setFactsCheckedAt(Instant value) {
        factsCheckedAt = value;
    }

    public Instant getCheckedAt() {
        return checkedAt;
    }

    public void setCheckedAt(Instant value) {
        checkedAt = value;
    }

    public String getLastError() {
        return lastError;
    }

    public void setLastError(String value) {
        lastError = value;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant value) {
        createdAt = value;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant value) {
        updatedAt = value;
    }
}
