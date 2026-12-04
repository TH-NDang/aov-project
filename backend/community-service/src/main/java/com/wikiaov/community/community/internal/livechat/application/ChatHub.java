package com.wikiaov.community.community.internal.livechat.application;

import com.wikiaov.community.community.internal.livechat.application.port.YouTubeChatSource;
import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import com.wikiaov.community.community.internal.livechat.domain.ChatRoomKey;
import com.wikiaov.community.community.internal.livechat.domain.ChatSource;
import com.wikiaov.community.community.internal.translation.application.ChatTranslations;
import com.wikiaov.community.platform.ApiException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * The rooms viewers follow now, in memory (ADR-046). Each second the hub reads what was written in its rooms, so every
 * process of the service passes on messages written through another; while a room has viewers it reads the YouTube chat
 * of its broadcast once for all of them, and translates new messages once for each language its viewers asked for. A
 * room nobody follows for {@link #IDLE} is let go.
 */
public class ChatHub implements AutoCloseable {
    /** How long a room nobody follows is kept. */
    static final Duration IDLE = Duration.ofMinutes(2);
    /** How far back each reading of the database looks, so a message whose transaction ended late is not missed. */
    static final Duration OVERLAP = Duration.ofSeconds(15);
    /** How often a followed room asks again whether its broadcast is live. */
    static final Duration RECHECK = Duration.ofMinutes(1);
    /** The wait after a reading of the YouTube chat failed for a reason that may pass. */
    static final Duration YOUTUBE_RETRY = Duration.ofMinutes(1);
    /** The wait after a translation failed, and after translation turned out to be off. */
    static final Duration TRANSLATION_RETRY = Duration.ofSeconds(30);
    static final Duration TRANSLATION_OFF_RETRY = Duration.ofMinutes(10);
    private static final int SEEN = 4_000;
    private static final Logger LOG = LoggerFactory.getLogger(ChatHub.class);

    private final LiveChatSettings settings;
    private final ChatStore store;
    private final ChatRooms rooms;
    private final YouTubeChatSource youtube;
    private final ChatQuota quota;
    private final ChatTranslations translations;
    private final Executor executor;
    private final Clock clock;
    private final Map<ChatRoomKey, LiveRoom> live = new ConcurrentHashMap<>();
    /** Rooms that read their YouTube chat; at most {@code maxRelays}, the first to ask keep their place. */
    private final Set<ChatRoomKey> relays = ConcurrentHashMap.newKeySet();
    private final AtomicInteger listeners = new AtomicInteger();

    public ChatHub(LiveChatSettings settings, ChatStore store, ChatRooms rooms, YouTubeChatSource youtube,
            ChatQuota quota, ChatTranslations translations, Executor executor, Clock clock) {
        this.settings = settings;
        this.store = store;
        this.rooms = rooms;
        this.youtube = youtube;
        this.quota = quota;
        this.translations = translations;
        this.executor = executor;
        this.clock = clock;
    }

    /** Stops the work under way when the service stops. */
    @Override
    public void close() {
        if (executor instanceof ExecutorService service) {
            service.shutdownNow();
        }
    }

    /** Someone who follows a room. */
    public interface Listener {
        /** Hands over an event. Must not block: a slow viewer must not hold up the room. */
        void deliver(ChatEvent event);
    }

    /** What a room tells its viewers. */
    public sealed interface ChatEvent {
    }

    /**
     * How the room stands.
     *
     * @param translation
     *            whether translation can run now; a viewer who asked for it sees it pause when it cannot
     */
    public record State(
            boolean open,
            YouTubeState youtube,
            boolean translation
    ) implements ChatEvent {
    }

    /**
     * New messages, oldest first. {@code spreadMillis} is how long the next batch of the same source is away: a viewer
     * can show the messages of a batch across it rather than all at once. Zero for messages to show at once.
     */
    public record Messages(
            List<ChatMessage> messages,
            long spreadMillis
    ) implements ChatEvent {
    }

    /** Messages taken down, by id. */
    public record Hidden(
            List<String> ids
    ) implements ChatEvent {
    }

    /** Messages in the viewer's language, by id. */
    public record Translations(
            String locale,
            Map<String, String> texts
    ) implements ChatEvent {
    }

    /** Nothing new: the stream is alive. */
    public record Ping() implements ChatEvent {
    }

    /** The YouTube chat of a room: read now, off (no key, no chat, not live), paused (quota) or ended. */
    public enum YouTubeState {
        ON,
        OFF,
        PAUSED,
        ENDED
    }

    /** A viewer's hold on a room; closing it lets the room go once nobody else follows it. */
    public final class Subscription implements AutoCloseable {
        private final LiveRoom room;
        private final Listener listener;
        private boolean closed;

        private Subscription(LiveRoom room, Listener listener) {
            this.room = room;
            this.listener = listener;
        }

        @Override
        public void close() {
            synchronized (this) {
                if (closed) {
                    return;
                }
                closed = true;
            }
            synchronized (room) {
                room.listeners.remove(listener);
                if (room.listeners.isEmpty()) {
                    room.emptySince = clock.instant();
                }
            }
            listeners.decrementAndGet();
        }
    }

    /**
     * Follows a room: the viewer first gets how it stands and its latest messages, then everything new.
     *
     * @param locale
     *            the language the viewer reads the chat in, or null to read it as written
     */
    public Subscription subscribe(ChatRooms.Room state, Listener listener, @Nullable String locale) {
        if (listeners.incrementAndGet() > settings.maxListeners()) {
            listeners.decrementAndGet();
            throw new ApiException(LiveChatErrorCode.LIVE_CHAT_FULL, "Too many viewers follow the chat now.");
        }
        var room = room(state);
        List<ChatMessage> recent;
        Map<String, String> translated;
        State now;
        synchronized (room) {
            room.listeners.put(listener, locale == null ? "" : locale);
            room.emptySince = null;
            recent = room.recent();
            translated = locale == null ? Map.of() : room.translated(locale, recent);
            now = room.state(translations.enabled());
        }
        listener.deliver(now);
        listener.deliver(new Messages(recent, 0));
        if (!translated.isEmpty()) {
            listener.deliver(new Translations(locale, translated));
        }
        return new Subscription(room, listener);
    }

    /** The latest messages of a room and how its YouTube chat stands, for a viewer who reads it once. */
    public Snapshot snapshot(ChatRooms.Room state) {
        var room = live.get(state.key());
        if (room == null) {
            var youtubeState = state.youtubeChatId() == null ? YouTubeState.OFF : YouTubeState.ON;
            return new Snapshot(store.newest(state.key(), settings.recent()), youtubeState);
        }
        synchronized (room) {
            return new Snapshot(room.recent(), room.youtube);
        }
    }

    public record Snapshot(
            List<ChatMessage> messages,
            YouTubeState youtube
    ) {
    }

    /** A message written through this process reaches the room's viewers at once. */
    public void written(ChatRoomKey key, ChatMessage message) {
        var room = live.get(key);
        if (room != null) {
            deliverNew(room, List.of(message), 0);
        }
    }

    /** A message hidden through this process leaves the room's viewers at once. */
    public void hidden(ChatRoomKey key, String id) {
        var room = live.get(key);
        if (room == null) {
            return;
        }
        boolean gone;
        synchronized (room) {
            gone = room.takeDown(id);
        }
        if (gone) {
            room.broadcast(new Hidden(List.of(id)));
        }
    }

    /** Rooms followed now, with how many follow each. */
    public Map<ChatRoomKey, Integer> followed() {
        var followed = new LinkedHashMap<ChatRoomKey, Integer>();
        live.forEach((key, room) -> followed.put(key, room.listeners.size()));
        return followed;
    }

    /** One beat: read new messages of every followed room, start what is due, let idle rooms go. */
    public void tick() {
        var now = clock.instant();
        for (var room : live.values()) {
            try {
                beat(room, now);
            } catch (RuntimeException failure) {
                LOG.warn("Chat room {} could not be updated: {}", room.key.key(), failure.toString());
            }
        }
    }

    private void beat(LiveRoom room, Instant now) {
        synchronized (room) {
            if (room.listeners.isEmpty()) {
                relays.remove(room.key);
                if (room.emptySince != null && !now.isBefore(room.emptySince.plus(IDLE))) {
                    live.remove(room.key, room);
                }
                return;
            }
        }

        readSite(room, now);
        if (!now.isBefore(room.nextCheck)) {
            room.nextCheck = now.plus(RECHECK);
            run(() -> recheck(room));
        }
        if (room.youtubeDue(now)) {
            run(() -> readYouTube(room));
        }
        for (var locale : room.locales()) {
            if (room.translationDue(locale, now)) {
                run(() -> translate(room, locale));
            }
        }
        if (!now.isBefore(room.lastPing.plus(settings.heartbeat()))) {
            room.lastPing = now;
            room.broadcast(new Ping());
        }
    }

    private void readSite(LiveRoom room, Instant now) {
        var since = room.lastRead == null ? now.minus(OVERLAP) : room.lastRead.minus(OVERLAP);
        var hiddenSince = room.lastRead == null ? now : room.lastRead;
        room.lastRead = now;
        var fresh = new ArrayList<ChatMessage>();
        var gone = new ArrayList<String>();
        for (var stored : store.since(room.key, since)) {
            String id = stored.message().id();
            synchronized (room) {
                if (stored.hidden()) {
                    if (room.takeDown(id)) {
                        gone.add(id);
                    }
                } else if (!room.seen.containsKey(id) && !room.gone.containsKey(id)) {
                    fresh.add(stored.message());
                }
            }
        }
        for (var id : store.hiddenSince(room.key, hiddenSince.minus(OVERLAP))) {
            synchronized (room) {
                if (room.takeDown(id.toString())) {
                    gone.add(id.toString());
                }
            }
        }
        deliverNew(room, fresh, 0);
        if (!gone.isEmpty()) {
            room.broadcast(new Hidden(gone));
        }
    }

    /** Asks again whether the broadcast is live; a stream that ended closes the room for writing. */
    private void recheck(LiveRoom room) {
        ChatRooms.Room state;
        try {
            state = rooms.room(room.key);
        } catch (ApiException gone) {
            state = new ChatRooms.Room(room.key, false, null);
        }
        State changed = null;
        synchronized (room) {
            boolean wasOpen = room.open;
            var wasYouTube = room.youtube;
            room.open = state.open();
            if (state.youtubeChatId() != null && !state.youtubeChatId().equals(room.chatId)) {
                room.chatId = state.youtubeChatId();
                room.pageToken = null;
                room.youtube = YouTubeState.ON;
            } else if (state.youtubeChatId() == null && room.youtube == YouTubeState.ON && !state.open()) {
                room.youtube = YouTubeState.ENDED;
                room.chatId = null;
            }
            if (wasOpen != room.open || wasYouTube != room.youtube) {
                changed = room.state(translations.enabled());
            }
        }
        if (changed != null) {
            room.broadcast(changed);
        }
    }

    private void readYouTube(LiveRoom room) {
        String chatId;
        String token;
        synchronized (room) {
            chatId = room.chatId;
            token = room.pageToken;
        }
        try {
            if (chatId == null) {
                return;
            }
            if (!quota.spend(YouTubeChatSource.MESSAGES_COST)) {
                pause(room, YouTubeState.PAUSED, Duration.ofMinutes(10));
                return;
            }
            YouTubeChatSource.Page page;
            try {
                page = youtube.messages(chatId, token);
            } catch (YouTubeChatSource.Unavailable failure) {
                if (failure.quota()) {
                    quota.exhaust();
                    pause(room, YouTubeState.PAUSED, Duration.ofMinutes(10));
                } else if (failure.ended()) {
                    rooms.forget(room.key);
                    pause(room, YouTubeState.ENDED, Duration.ofDays(1));
                } else {
                    LOG.warn("The YouTube chat of {} could not be read: {}", room.key.videoId(), failure.getMessage());
                    pause(room, room.youtube, YOUTUBE_RETRY);
                }
                return;
            }

            var wait = settings.youtubeInterval().compareTo(page.pause()) >= 0
                    ? settings.youtubeInterval()
                    : page.pause();
            boolean first;
            List<String> gone = new ArrayList<>();
            State changed = null;
            synchronized (room) {
                first = room.pageToken == null;
                room.pageToken = page.nextPageToken();
                room.nextYouTube = clock.instant().plus(wait);
                for (var id : page.deleted()) {
                    if (room.takeDown(id)) {
                        gone.add(id);
                    }
                }
                if (page.ended() || room.youtube != YouTubeState.ON) {
                    room.youtube = page.ended() ? YouTubeState.ENDED : YouTubeState.ON;
                    if (page.ended()) {
                        room.chatId = null;
                    }
                    changed = room.state(translations.enabled());
                }
            }
            // The first reading brings what was said before anyone here followed: shown at once, not spread out.
            deliverNew(room, page.messages(), first ? 0 : wait.toMillis());
            if (!gone.isEmpty()) {
                room.broadcast(new Hidden(gone));
            }
            if (changed != null) {
                room.broadcast(changed);
            }
        } finally {
            synchronized (room) {
                room.readingYouTube = false;
            }
        }
    }

    private void pause(LiveRoom room, YouTubeState state, Duration wait) {
        State changed = null;
        synchronized (room) {
            room.nextYouTube = clock.instant().plus(wait);
            if (room.youtube != state) {
                room.youtube = state;
                if (state == YouTubeState.ENDED) {
                    room.chatId = null;
                }
                changed = room.state(translations.enabled());
            }
        }
        if (changed != null) {
            room.broadcast(changed);
        }
    }

    private void translate(LiveRoom room, String locale) {
        List<ChatTranslations.Line> lines;
        synchronized (room) {
            lines = room.untranslated(locale, settings.translationBatch()).stream()
                    .map(message -> new ChatTranslations.Line(message.id(), message.text())).toList();
        }
        Map<String, String> texts = Map.of();
        Instant retry = null;
        try {
            if (!lines.isEmpty()) {
                texts = translations.translate(locale, lines);
            }
        } catch (ApiException failure) {
            boolean off = !translations.enabled();
            retry = clock.instant().plus(off ? TRANSLATION_OFF_RETRY : TRANSLATION_RETRY);
            if (off) {
                room.broadcast(locale, room.stateNow(false));
            }
        } finally {
            synchronized (room) {
                var work = room.work(locale);
                work.running = false;
                work.next = retry != null ? retry : clock.instant().plus(settings.translationEvery());
                if (!texts.isEmpty()) {
                    work.count(texts.size(), clock.instant());
                }
                texts.forEach(work.done::put);
            }
        }
        var shown = new LinkedHashMap<String, String>();
        texts.forEach((id, text) -> {
            if (!text.isEmpty()) {
                shown.put(id, text);
            }
        });
        if (!shown.isEmpty()) {
            room.broadcast(locale, new Translations(locale, shown));
        }
    }

    private void deliverNew(LiveRoom room, List<ChatMessage> messages, long spread) {
        var fresh = new ArrayList<ChatMessage>();
        synchronized (room) {
            for (var message : messages) {
                if (room.seen.put(message.id(), Boolean.TRUE) == null && !room.gone.containsKey(message.id())) {
                    room.keep(message);
                    fresh.add(message);
                }
            }
        }
        if (!fresh.isEmpty()) {
            room.broadcast(new Messages(fresh, spread));
        }
    }

    private LiveRoom room(ChatRooms.Room state) {
        return live.computeIfAbsent(state.key(), key -> {
            var room = new LiveRoom(key);
            room.open = state.open();
            room.chatId = state.youtubeChatId();
            room.youtube = state.youtubeChatId() == null ? YouTubeState.OFF : YouTubeState.ON;
            room.nextCheck = clock.instant().plus(RECHECK);
            room.lastPing = clock.instant();
            for (var message : store.newest(key, settings.recent())) {
                room.seen.put(message.id(), Boolean.TRUE);
                room.keep(message);
            }
            return room;
        });
    }

    private void run(Runnable task) {
        try {
            executor.execute(task);
        } catch (RuntimeException refused) {
            LOG.warn("A chat task could not start: {}", refused.toString());
        }
    }

    /** A followed room: its viewers, its latest messages and the work it has under way. */
    private final class LiveRoom {
        final ChatRoomKey key;
        final Map<Listener, String> listeners = new ConcurrentHashMap<>();
        final Deque<ChatMessage> site = new ArrayDeque<>();
        final Deque<ChatMessage> platform = new ArrayDeque<>();
        final Map<String, Boolean> seen = bounded(SEEN);
        final Map<String, Boolean> gone = bounded(SEEN);
        final Map<String, Work> work = new LinkedHashMap<>();
        @Nullable
        Instant emptySince;
        @Nullable
        Instant lastRead;
        Instant nextCheck = Instant.EPOCH;
        Instant lastPing = Instant.EPOCH;
        boolean open;
        YouTubeState youtube = YouTubeState.OFF;
        @Nullable
        String chatId;
        @Nullable
        String pageToken;
        Instant nextYouTube = Instant.EPOCH;
        boolean readingYouTube;

        LiveRoom(ChatRoomKey key) {
            this.key = key;
        }

        void keep(ChatMessage message) {
            var ring = message.source() == ChatSource.SITE ? site : platform;
            ring.addLast(message);
            while (ring.size() > settings.recent()) {
                ring.pollFirst();
            }
        }

        /** Takes a message down; false when it was down already. */
        boolean takeDown(String id) {
            if (gone.put(id, Boolean.TRUE) != null) {
                return false;
            }
            site.removeIf(message -> message.id().equals(id));
            platform.removeIf(message -> message.id().equals(id));
            return true;
        }

        /** The latest messages of both sources, oldest first. */
        List<ChatMessage> recent() {
            return Stream.concat(site.stream(), platform.stream())
                    .sorted(Comparator.comparing(ChatMessage::at).thenComparing(ChatMessage::id)).toList();
        }

        State state(boolean translation) {
            return new State(open, youtube, translation);
        }

        State stateNow(boolean translation) {
            synchronized (this) {
                return state(translation);
            }
        }

        Set<String> locales() {
            var wanted = new LinkedHashSet<String>();
            listeners.values().forEach(locale -> {
                if (!locale.isEmpty()) {
                    wanted.add(locale);
                }
            });
            return wanted;
        }

        boolean youtubeDue(Instant now) {
            synchronized (this) {
                if (readingYouTube || chatId == null || youtube == YouTubeState.ENDED || now.isBefore(nextYouTube)) {
                    if (chatId == null) {
                        relays.remove(key);
                    }
                    return false;
                }
                if (!relays.contains(key)) {
                    synchronized (relays) {
                        if (relays.size() >= settings.maxRelays()) {
                            // Another room holds every place: this one waits, and says so.
                            nextYouTube = now.plus(YOUTUBE_RETRY);
                            if (youtube != YouTubeState.PAUSED) {
                                youtube = YouTubeState.PAUSED;
                                broadcast(state(translations.enabled()));
                            }
                            return false;
                        }
                        relays.add(key);
                    }
                }
                readingYouTube = true;
                return true;
            }
        }

        boolean translationDue(String locale, Instant now) {
            synchronized (this) {
                var job = work(locale);
                if (job.running || now.isBefore(job.next) || job.spent(now) >= settings.translationsPerHour()
                        || untranslated(locale, 1).isEmpty()) {
                    return false;
                }
                job.running = true;
                return true;
            }
        }

        Work work(String locale) {
            return work.computeIfAbsent(locale, ignored -> new Work());
        }

        /** Messages not yet translated into the language, newest first. */
        List<ChatMessage> untranslated(String locale, int size) {
            var done = work(locale).done;
            var all = recent();
            var waiting = new ArrayList<ChatMessage>();
            for (int index = all.size() - 1; index >= 0 && waiting.size() < size; index--) {
                if (!done.containsKey(all.get(index).id())) {
                    waiting.add(all.get(index));
                }
            }
            return waiting;
        }

        /** What is known of the messages in the language, leaving out those that needed none. */
        Map<String, String> translated(String locale, Collection<ChatMessage> messages) {
            var done = work(locale).done;
            var found = new LinkedHashMap<String, String>();
            for (var message : messages) {
                var text = done.get(message.id());
                if (text != null && !text.isEmpty()) {
                    found.put(message.id(), text);
                }
            }
            return found;
        }

        void broadcast(ChatEvent event) {
            listeners.keySet().forEach(listener -> listener.deliver(event));
        }

        void broadcast(String locale, ChatEvent event) {
            listeners.forEach((listener, wanted) -> {
                if (wanted.equals(locale)) {
                    listener.deliver(event);
                }
            });
        }
    }

    /** The translation of a room into one language. */
    private static final class Work {
        final Map<String, String> done = bounded(SEEN);
        final Deque<Instant> hour = new ArrayDeque<>();
        boolean running;
        Instant next = Instant.EPOCH;

        void count(int messages, Instant now) {
            for (int index = 0; index < messages; index++) {
                hour.addLast(now);
            }
        }

        int spent(Instant now) {
            while (!hour.isEmpty() && !hour.peekFirst().isAfter(now.minus(Duration.ofHours(1)))) {
                hour.pollFirst();
            }
            return hour.size();
        }
    }

    private static <V> Map<String, V> bounded(int size) {
        return new LinkedHashMap<>(16, 0.75f, false) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, V> eldest) {
                return size() > size;
            }
        };
    }
}
