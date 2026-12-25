package com.wikiaov.community.community.internal.livechat.application.port;

import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/**
 * The chat of a YouTube broadcast, through the Data API (ADR-046). Every method throws {@link Unavailable} when YouTube
 * cannot be read now.
 */
public interface YouTubeChatSource {
    /** Units one reading of a chat costs. */
    int MESSAGES_COST = 5;
    /** Units one reading of a video costs. */
    int VIDEO_COST = 1;

    /** Whether the Data API can be called at all, that is, a key is configured. */
    boolean enabled();

    /** Whether the video is live now and the id of its chat; empty when YouTube has no such public video. One unit. */
    Optional<Broadcast> broadcast(String videoId);

    /** The chat's messages after {@code pageToken}, or its newest ones without one. Five units. */
    Page messages(String liveChatId, @Nullable String pageToken);

    /**
     * @param title
     *            what the video is called on YouTube
     * @param chatId
     *            null when the video has no chat that can be read, such as one that ended or one with chat turned off
     */
    record Broadcast(
            String videoId,
            @Nullable String title,
            boolean live,
            @Nullable String chatId
    ) {
    }

    /**
     * @param deleted
     *            messages the chat's moderators removed, by the ids messages carry here
     * @param ended
     *            the chat has closed: nothing further will come
     */
    record Page(
            List<ChatMessage> messages,
            List<String> deleted,
            @Nullable String nextPageToken,
            Duration pause,
            boolean ended
    ) {
        public Page {
            messages = List.copyOf(messages);
            deleted = List.copyOf(deleted);
        }
    }

    /** YouTube did not answer or refused; {@code ended} when the chat is gone, {@code quota} when the day is spent. */
    class Unavailable extends RuntimeException {
        private final boolean quota;
        private final boolean ended;

        public Unavailable(String message, boolean quota, boolean ended) {
            super(message, null, false, false);
            this.quota = quota;
            this.ended = ended;
        }

        public boolean quota() {
            return quota;
        }

        public boolean ended() {
            return ended;
        }
    }
}
