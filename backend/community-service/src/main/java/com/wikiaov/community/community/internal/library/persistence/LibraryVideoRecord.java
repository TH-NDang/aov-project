package com.wikiaov.community.community.internal.library.persistence;

import com.wikiaov.community.community.internal.library.domain.LibraryCategory;
import com.wikiaov.community.community.internal.library.domain.LibraryStatus;
import com.wikiaov.community.community.internal.library.domain.PlayerMatch;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.library.domain.VideoGame;
import jakarta.persistence.Column;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

/** An upload of an official channel: what it is about, the heroes it shows, whether the Wiki shows it (ADR-047). */
@Entity
@Table(schema = "community", name = "library_video")
public class LibraryVideoRecord implements Persistable<UUID> {
    @Id
    private UUID id;
    @Version
    private long version;
    private UUID channelId;
    private String youtubeId;
    @Enumerated(EnumType.STRING)
    private VideoForm form;
    private String title;
    private Instant publishedAt;
    private Integer durationSeconds;
    private Long viewCount;
    @Enumerated(EnumType.STRING)
    private LibraryCategory category;
    private boolean categoryByEditor;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<UUID> heroIds = new ArrayList<>();
    private boolean heroesByEditor;
    /** The games the description lists, for a video that follows a player through a match (ADR-105). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<VideoGame> games = new ArrayList<>();
    /** What the description of a player's-view video says, for the heroes, player and teams it names (ADR-105). */
    private String playerWords;
    private boolean playerView;
    /** Whom a player's-view video follows, and through which match once that is certain (ADR-109). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private PlayerMatch playerMatch;
    private boolean matchByEditor;
    @Enumerated(EnumType.STRING)
    private LibraryStatus status;
    private Instant goneAt;
    private Instant factsCheckedAt;
    private Instant createdAt;
    private Instant updatedAt;

    /** Whether the row exists, so saving a new one inserts it without reading first. */
    @Transient
    private boolean stored;

    protected LibraryVideoRecord() {
    }

    public LibraryVideoRecord(UUID id) {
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

    public UUID getChannelId() {
        return channelId;
    }

    public void setChannelId(UUID value) {
        channelId = value;
    }

    public String getYoutubeId() {
        return youtubeId;
    }

    public void setYoutubeId(String value) {
        youtubeId = value;
    }

    public VideoForm getForm() {
        return form;
    }

    public void setForm(VideoForm value) {
        form = value;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String value) {
        title = value;
    }

    public Instant getPublishedAt() {
        return publishedAt;
    }

    public void setPublishedAt(Instant value) {
        publishedAt = value;
    }

    public Integer getDurationSeconds() {
        return durationSeconds;
    }

    public void setDurationSeconds(Integer value) {
        durationSeconds = value;
    }

    public Long getViewCount() {
        return viewCount;
    }

    public void setViewCount(Long value) {
        viewCount = value;
    }

    public LibraryCategory getCategory() {
        return category;
    }

    public void setCategory(LibraryCategory value) {
        category = value;
    }

    public boolean isCategoryByEditor() {
        return categoryByEditor;
    }

    public void setCategoryByEditor(boolean value) {
        categoryByEditor = value;
    }

    public List<UUID> getHeroIds() {
        return heroIds;
    }

    public void setHeroIds(List<UUID> value) {
        heroIds = value;
    }

    public boolean isHeroesByEditor() {
        return heroesByEditor;
    }

    public void setHeroesByEditor(boolean value) {
        heroesByEditor = value;
    }

    public List<VideoGame> getGames() {
        return games;
    }

    public void setGames(List<VideoGame> value) {
        games = value;
    }

    public String getPlayerWords() {
        return playerWords;
    }

    public void setPlayerWords(String value) {
        playerWords = value;
    }

    public boolean isPlayerView() {
        return playerView;
    }

    public void setPlayerView(boolean value) {
        playerView = value;
    }

    public PlayerMatch getPlayerMatch() {
        return playerMatch;
    }

    public void setPlayerMatch(PlayerMatch value) {
        playerMatch = value;
    }

    public boolean isMatchByEditor() {
        return matchByEditor;
    }

    public void setMatchByEditor(boolean value) {
        matchByEditor = value;
    }

    public LibraryStatus getStatus() {
        return status;
    }

    public void setStatus(LibraryStatus value) {
        status = value;
    }

    public Instant getGoneAt() {
        return goneAt;
    }

    public void setGoneAt(Instant value) {
        goneAt = value;
    }

    public Instant getFactsCheckedAt() {
        return factsCheckedAt;
    }

    public void setFactsCheckedAt(Instant value) {
        factsCheckedAt = value;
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
