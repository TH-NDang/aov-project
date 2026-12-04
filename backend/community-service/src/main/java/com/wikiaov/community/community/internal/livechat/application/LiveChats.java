package com.wikiaov.community.community.internal.livechat.application;

import com.wikiaov.community.community.internal.livechat.application.ChatHub.Listener;
import com.wikiaov.community.community.internal.livechat.application.ChatHub.Subscription;
import com.wikiaov.community.community.internal.livechat.application.ChatHub.YouTubeState;
import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import com.wikiaov.community.community.internal.livechat.domain.ChatRoomKey;
import com.wikiaov.community.community.internal.livechat.domain.ChatText;
import com.wikiaov.community.community.internal.translation.application.ChatTranslations;
import com.wikiaov.community.community.internal.translation.application.TranslationErrorCode;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.CommunityActor;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

/**
 * The chat beside a live broadcast (ADR-046): anyone reads it, a signed-in account writes in it while the broadcast is
 * live, its writer or a moderator takes a message down, and a moderator stops an account from writing for a while.
 */
@Service
public class LiveChats {
    /** The longest a moderator stops an account from writing at once. */
    static final Duration LONGEST_MUTE = Duration.ofDays(365);
    /** How far back a moderator reads a room. */
    static final Duration MODERATED = Duration.ofHours(12);

    private final ChatRooms rooms;
    private final ChatHub hub;
    private final ChatStore store;
    private final LiveChatSettings settings;
    private final ChatTranslations translations;
    private final Clock clock = Clock.systemUTC();

    LiveChats(ChatRooms rooms, ChatHub hub, ChatStore store, LiveChatSettings settings,
            ChatTranslations translations) {
        this.rooms = rooms;
        this.hub = hub;
        this.store = store;
        this.settings = settings;
        this.translations = translations;
    }

    /**
     * A room as a viewer finds it: whether it is open for writing, how its YouTube chat stands, and its latest messages
     * of both sources, oldest first.
     */
    public record RoomView(
            String platform,
            String videoId,
            boolean open,
            YouTubeState youtube,
            boolean translation,
            List<String> translationLocales,
            List<ChatMessage> messages
    ) {
    }

    public RoomView room(String platform, String videoId) {
        var state = rooms.room(key(platform, videoId));
        var snapshot = hub.snapshot(state);
        boolean translation = translations.enabled();
        return new RoomView(state.key().platform(), state.key().videoId(), state.open(), snapshot.youtube(),
                translation, translation ? translations.locales() : List.of(), snapshot.messages());
    }

    /**
     * Follows a room for as long as the subscription is open.
     *
     * @param locale
     *            the language to read the chat in, or null to read it as written
     */
    public Subscription follow(String platform, String videoId, @Nullable String locale, Listener listener) {
        if (locale != null && !translations.supports(locale)) {
            throw new ApiException(TranslationErrorCode.TRANSLATION_UNSUPPORTED_LOCALE,
                    "Chat is translated into " + String.join(", ", translations.locales()) + ".",
                    Map.of("locales", translations.locales()));
        }
        return hub.subscribe(rooms.room(key(platform, videoId)), listener, locale);
    }

    /** Writes in a room as the account signed in. */
    public ChatMessage write(String platform, String videoId, String body) {
        var actor = CommunityActor.require();
        var key = key(platform, videoId);
        String text;
        try {
            text = ChatText.clean(body).orElseThrow(() -> invalid("Write something to send."));
        } catch (IllegalArgumentException tooLong) {
            throw invalid(tooLong.getMessage());
        }
        var state = rooms.room(key);
        if (!state.open()) {
            throw new ApiException(LiveChatErrorCode.LIVE_CHAT_CLOSED,
                    "The broadcast is not live, so its chat is read only.");
        }

        var now = clock.instant();
        var muted = store.mutedUntil(actor.key(), now);
        if (muted.isPresent()) {
            throw new ApiException(LiveChatErrorCode.LIVE_CHAT_MUTED, "A moderator stopped this account from chatting.",
                    Map.of("until", muted.get().toString()));
        }
        pace(actor.key(), text, now);

        var message = store.write(key, actor, text, now);
        hub.written(key, message);
        return message;
    }

    /** Takes down a message its writer wrote. */
    public void remove(UUID messageId) {
        var actor = CommunityActor.require();
        var row = store.find(messageId).filter(found -> found.getActor().equals(actor.key()))
                .orElseThrow(ChatRooms::missing);

        if (store.hide(messageId, true, actor.key(), clock.instant())) {
            hub.hidden(roomOf(row.getRoom()), messageId.toString());
        }
    }

    /** A moderator's view of a room: the last hours, taken-down messages included. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public List<ModeratedMessage> moderated(String platform, String videoId) {
        var key = key(platform, videoId);
        var now = clock.instant();
        return store.moderated(key, now.minus(MODERATED), now);
    }

    /** Rooms followed now, with how many follow each. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public List<FollowedRoom> followed() {
        return hub.followed().entrySet().stream()
                .map(entry -> new FollowedRoom(entry.getKey().platform(), entry.getKey().videoId(), entry.getValue()))
                .toList();
    }

    public record FollowedRoom(
            String platform,
            String videoId,
            int viewers
    ) {
    }

    /** Takes a message down, or puts it back. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public void moderate(UUID messageId, boolean hidden) {
        var actor = CommunityActor.require();
        var row = store.find(messageId).orElseThrow(ChatRooms::missing);

        if (store.hide(messageId, hidden, actor.key(), clock.instant()) && hidden) {
            hub.hidden(roomOf(row.getRoom()), messageId.toString());
        }
    }

    /**
     * Stops the writer of a message from writing in any room for some hours, or lets them write again with zero hours.
     */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public @Nullable Instant mute(UUID messageId, int hours, @Nullable String reason) {
        var actor = CommunityActor.require();
        if (hours < 0 || Duration.ofHours(hours).compareTo(LONGEST_MUTE) > 0) {
            throw invalid("Mute for 0 to " + LONGEST_MUTE.toHours() + " hours.");
        }
        if (reason != null && reason.codePointCount(0, reason.length()) > 200) {
            throw invalid("A reason has at most 200 characters.");
        }
        var row = store.find(messageId).orElseThrow(ChatRooms::missing);

        var now = clock.instant();
        Instant until = hours == 0 ? null : now.plus(Duration.ofHours(hours));
        store.mute(row.getActor(), until, reason == null || reason.isBlank() ? null : reason.strip(), actor.key(),
                now);
        return until;
    }

    /** One message every {@code minGap}, {@code perMinute} a minute, and never the same one twice in a row. */
    private void pace(String actor, String text, Instant now) {
        var window = settings.repeatWindow().compareTo(Duration.ofMinutes(1)) > 0
                ? settings.repeatWindow()
                : Duration.ofMinutes(1);
        var written = store.writtenSince(actor, now.minus(window));
        if (!written.isEmpty() && written.getFirst().getCreatedAt().isAfter(now.minus(settings.minGap()))) {
            throw tooFast("Wait a moment before the next message.", settings.minGap());
        }
        long lastMinute = written.stream().filter(row -> row.getCreatedAt().isAfter(now.minus(Duration.ofMinutes(1))))
                .count();
        if (lastMinute >= settings.perMinute()) {
            throw tooFast("Too many messages in the last minute.", Duration.ofSeconds(20));
        }
        String same = ChatText.sameness(text);
        boolean repeated = !same.isEmpty() && written.stream()
                .filter(row -> row.getCreatedAt().isAfter(now.minus(settings.repeatWindow())))
                .anyMatch(row -> ChatText.sameness(row.getBody()).equals(same));
        if (repeated) {
            throw tooFast("This message was just sent.", settings.repeatWindow());
        }
    }

    private static ChatRoomKey key(String platform, String videoId) {
        return ChatRoomKey.of(platform, videoId).orElseThrow(ChatRooms::missing);
    }

    private static ChatRoomKey roomOf(String stored) {
        int colon = stored.indexOf(':');
        return new ChatRoomKey(stored.substring(0, colon), stored.substring(colon + 1));
    }

    private static ApiException invalid(String detail) {
        return new ApiException(LiveChatErrorCode.LIVE_CHAT_INVALID, detail);
    }

    private static ApiException tooFast(String detail, Duration retry) {
        return new ApiException(LiveChatErrorCode.LIVE_CHAT_TOO_FAST, detail,
                Map.of("retryAfterSeconds", Math.max(1, retry.toSeconds())));
    }
}
