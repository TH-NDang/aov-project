package com.wikiaov.community.community.internal.livechat.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Expiry;
import com.wikiaov.community.community.internal.domain.PageRules;
import com.wikiaov.community.community.internal.livechat.application.port.YouTubeChatSource;
import com.wikiaov.community.community.internal.livechat.application.port.YouTubeChatSource.Broadcast;
import com.wikiaov.community.community.internal.livechat.domain.ChatRoomKey;
import com.wikiaov.community.community.internal.social.persistence.PageLiveRepository;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.CompetitionVideos;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Which broadcasts have a room, and whether they are live (ADR-046). A room exists for a video the site shows: the
 * broadcast of a published page, or a video a published competition links. It is open for writing while YouTube says
 * the video is live; without the Data API, while the site shows it.
 */
@Component
class ChatRooms {
    static final Duration KNOWN_KEPT = Duration.ofMinutes(2);
    static final Duration LIVE_KEPT = Duration.ofMinutes(2);
    static final Duration OFF_AIR_KEPT = Duration.ofMinutes(5);
    static final Duration FAILURE_KEPT = Duration.ofMinutes(1);
    private static final Logger LOG = LoggerFactory.getLogger(ChatRooms.class);

    private final PageLiveRepository lives;
    private final CompetitionVideos competitions;
    private final YouTubeChatSource youtube;
    private final ChatQuota quota;
    private final Cache<String, Boolean> known = Caffeine.newBuilder().expireAfterWrite(KNOWN_KEPT)
            .maximumSize(5_000).build();
    private final Cache<String, Kept> broadcasts = Caffeine.newBuilder()
            .expireAfter(new Expiry<String, Kept>() {
                @Override
                public long expireAfterCreate(String key, Kept value, long now) {
                    return value.lifetime().toNanos();
                }

                @Override
                public long expireAfterUpdate(String key, Kept value, long now, long current) {
                    return value.lifetime().toNanos();
                }

                @Override
                public long expireAfterRead(String key, Kept value, long now, long current) {
                    return current;
                }
            }).maximumSize(2_000).build();

    ChatRooms(PageLiveRepository lives, CompetitionVideos competitions, YouTubeChatSource youtube, ChatQuota quota) {
        this.lives = lives;
        this.competitions = competitions;
        this.youtube = youtube;
        this.quota = quota;
    }

    /** How a room stands: whether writing is open and the chat YouTube holds for it. */
    record Room(
            ChatRoomKey key,
            boolean open,
            @Nullable String youtubeChatId
    ) {
    }

    /** The room of a broadcast the site shows; 404 for any other. */
    Room room(ChatRoomKey key) {
        if (!shown(key)) {
            throw missing();
        }
        if (!youtube.enabled()) {
            return new Room(key, true, null);
        }

        var broadcast = broadcast(key.videoId());
        if (broadcast == null) {
            // YouTube cannot say now: the room stays open, as without the Data API.
            return new Room(key, true, null);
        }
        return new Room(key, broadcast.live(), broadcast.live() ? broadcast.chatId() : null);
    }

    /** What YouTube calls the video of a room; null when it cannot say now. */
    @Nullable
    String title(ChatRoomKey key) {
        var broadcast = youtube.enabled() ? broadcast(key.videoId()) : null;
        return broadcast == null ? null : broadcast.title();
    }

    /** Whether the site shows the broadcast, kept a short while. */
    boolean shown(ChatRoomKey key) {
        return known.get(key.key(), ignored -> lives.playsVideo(key.videoId(),
                Instant.now().minus(PageRules.LIVE_WINDOW)) || competitions.namesYouTubeVideo(key.videoId()));
    }

    /** Forgets what YouTube said of a video, after its chat ended. */
    void forget(ChatRoomKey key) {
        broadcasts.invalidate(key.videoId());
    }

    private @Nullable Broadcast broadcast(String videoId) {
        var kept = broadcasts.getIfPresent(videoId);
        if (kept != null) {
            return kept.broadcast();
        }
        if (!quota.spend(YouTubeChatSource.VIDEO_COST)) {
            return null;
        }

        Optional<Broadcast> found;
        try {
            found = youtube.broadcast(videoId);
        } catch (YouTubeChatSource.Unavailable failure) {
            if (failure.quota()) {
                quota.exhaust();
            }
            LOG.warn("YouTube could not say whether {} is live: {}", videoId, failure.getMessage());
            broadcasts.put(videoId, new Kept(null, FAILURE_KEPT));
            return null;
        }
        var broadcast = found.orElse(new Broadcast(videoId, null, false, null));
        broadcasts.put(videoId, new Kept(broadcast, broadcast.live() ? LIVE_KEPT : OFF_AIR_KEPT));
        return broadcast;
    }

    static ApiException missing() {
        return new ApiException(LiveChatErrorCode.LIVE_CHAT_NOT_FOUND, "The site shows no such broadcast.");
    }

    private record Kept(
            @Nullable Broadcast broadcast,
            Duration lifetime
    ) {
    }
}
