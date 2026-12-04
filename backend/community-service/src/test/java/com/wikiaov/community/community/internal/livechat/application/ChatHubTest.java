package com.wikiaov.community.community.internal.livechat.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.community.internal.livechat.application.ChatHub.ChatEvent;
import com.wikiaov.community.community.internal.livechat.application.ChatHub.Hidden;
import com.wikiaov.community.community.internal.livechat.application.ChatHub.Messages;
import com.wikiaov.community.community.internal.livechat.application.ChatHub.State;
import com.wikiaov.community.community.internal.livechat.application.ChatHub.Translations;
import com.wikiaov.community.community.internal.livechat.application.ChatHub.YouTubeState;
import com.wikiaov.community.community.internal.livechat.application.port.YouTubeChatSource;
import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import com.wikiaov.community.community.internal.livechat.domain.ChatRoomKey;
import com.wikiaov.community.community.internal.livechat.domain.ChatSource;
import com.wikiaov.community.community.internal.translation.application.ChatTranslations;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class ChatHubTest {
    static final ChatRoomKey ROOM = new ChatRoomKey("youtube", "zrmBrMzQbJ0");
    static final Instant START = Instant.parse("2026-12-04T10:00:00Z");
    final MovingClock clock = new MovingClock();
    final ChatStore store = mock(ChatStore.class);
    final ChatRooms rooms = mock(ChatRooms.class);
    final ChatTranslations translations = mock(ChatTranslations.class);
    final FakeYouTube youtube = new FakeYouTube();

    ChatHub hub(int units) {
        var settings = new LiveChatSettings("key", "https://api", units, Duration.ofSeconds(12), 60, 100, 3,
                Duration.ofSeconds(20), Duration.ofMinutes(30), Duration.ofSeconds(2), 12, Duration.ofMinutes(1), 40,
                Duration.ofSeconds(3), 2000);
        return new ChatHub(settings, store, rooms, youtube, new ChatQuota(units, clock), translations, Runnable::run,
                clock);
    }

    @Test
    void aNewViewerGetsTheRoomAndItsLatestMessagesFirst() {
        var first = site("Chào mọi người");
        when(store.newest(ROOM, 60)).thenReturn(List.of(first));
        var viewer = new Viewer();

        hub(100).subscribe(new ChatRooms.Room(ROOM, true, null), viewer, null);

        assertThat(viewer.events).containsExactly(new State(true, YouTubeState.OFF, false),
                new Messages(List.of(first), 0));
    }

    @Test
    void aMessageWrittenThroughAnotherProcessArrivesOnceOnTheNextBeat() {
        var hub = hub(100);
        var viewer = new Viewer();
        hub.subscribe(new ChatRooms.Room(ROOM, true, null), viewer, null);
        var written = site("Đánh hay quá");
        when(store.since(eq(ROOM), any())).thenReturn(List.of(new ChatStore.Stored(written, false)));

        hub.tick();
        clock.move(Duration.ofSeconds(1));
        hub.tick();
        hub.written(ROOM, written);

        assertThat(viewer.messages()).containsExactly(written);
    }

    @Test
    void theYouTubeChatIsReadOnceForEveryViewerAndSpreadAcrossTheWait() {
        var hub = hub(100);
        var one = new Viewer();
        var two = new Viewer();
        var state = new ChatRooms.Room(ROOM, true, "chat");
        hub.subscribe(state, one, null);
        hub.subscribe(state, two, null);
        var earlier = youtube("Trước khi vào");
        var later = youtube("Vừa xong");
        youtube.pages
                .add(new YouTubeChatSource.Page(List.of(earlier), List.of(), "next", Duration.ofSeconds(4), false));
        youtube.pages.add(new YouTubeChatSource.Page(List.of(later), List.of(), "after", Duration.ofSeconds(4), false));

        hub.tick();
        clock.move(Duration.ofSeconds(5));
        hub.tick();
        clock.move(Duration.ofSeconds(7));
        hub.tick();

        assertThat(youtube.tokens).containsExactly(null, "next");
        assertThat(one.events).contains(new Messages(List.of(earlier), 0), new Messages(List.of(later), 12_000));
        assertThat(two.messages()).containsExactly(earlier, later);
    }

    @Test
    void aSpentQuotaPausesTheYouTubeChatWhileTheSiteChatGoesOn() {
        var hub = hub(0);
        var viewer = new Viewer();
        hub.subscribe(new ChatRooms.Room(ROOM, true, "chat"), viewer, null);

        hub.tick();

        assertThat(youtube.tokens).isEmpty();
        assertThat(viewer.events).contains(new State(true, YouTubeState.PAUSED, false));
    }

    @Test
    void newMessagesAreTranslatedOnceForEveryViewerOfALanguage() {
        var message = site("Gánh team đi anh");
        when(store.newest(ROOM, 60)).thenReturn(List.of(message));
        when(translations.enabled()).thenReturn(true);
        when(translations.translate(eq("en-US"), anyList())).thenReturn(Map.of(message.id(), "Carry the team, bro"));
        var hub = hub(100);
        var english = new Viewer();
        var alsoEnglish = new Viewer();
        var asWritten = new Viewer();
        var state = new ChatRooms.Room(ROOM, true, null);
        hub.subscribe(state, english, "en-US");
        hub.subscribe(state, alsoEnglish, "en-US");
        hub.subscribe(state, asWritten, null);

        hub.tick();
        clock.move(Duration.ofSeconds(4));
        hub.tick();

        var translated = new Translations("en-US", Map.of(message.id(), "Carry the team, bro"));
        assertThat(english.events).contains(translated);
        assertThat(alsoEnglish.events).contains(translated);
        assertThat(asWritten.events).noneMatch(Translations.class::isInstance);
        verify(translations, times(1)).translate(eq("en-US"), anyList());
    }

    @Test
    void aViewerArrivingLaterGetsTheTranslationsAlreadyMade() {
        var message = site("Gánh team đi anh");
        when(store.newest(ROOM, 60)).thenReturn(List.of(message));
        when(translations.enabled()).thenReturn(true);
        when(translations.translate(eq("en-US"), anyList())).thenReturn(Map.of(message.id(), "Carry the team, bro"));
        var hub = hub(100);
        var state = new ChatRooms.Room(ROOM, true, null);
        hub.subscribe(state, new Viewer(), "en-US");
        hub.tick();
        var late = new Viewer();

        hub.subscribe(state, late, "en-US");

        assertThat(late.events).contains(new Translations("en-US", Map.of(message.id(), "Carry the team, bro")));
    }

    @Test
    void aHiddenMessageLeavesTheViewersAndTheRoom() {
        var message = site("spam spam");
        when(store.newest(ROOM, 60)).thenReturn(List.of(message));
        var hub = hub(100);
        var viewer = new Viewer();
        var state = new ChatRooms.Room(ROOM, true, null);
        hub.subscribe(state, viewer, null);

        hub.hidden(ROOM, message.id());

        assertThat(viewer.events).contains(new Hidden(List.of(message.id())));
        assertThat(hub.snapshot(state).messages()).isEmpty();
    }

    @Test
    void aRoomNobodyFollowsIsLetGoAfterAWhile() {
        var hub = hub(100);
        var subscription = hub.subscribe(new ChatRooms.Room(ROOM, true, null), new Viewer(), null);

        subscription.close();
        hub.tick();
        assertThat(hub.followed()).containsEntry(ROOM, 0);
        clock.move(ChatHub.IDLE);
        hub.tick();

        assertThat(hub.followed()).isEmpty();
        verify(store, never()).since(eq(ROOM), any());
    }

    @Test
    void aBroadcastThatEndsClosesTheRoomOnTheNextCheck() {
        var hub = hub(100);
        var viewer = new Viewer();
        hub.subscribe(new ChatRooms.Room(ROOM, true, null), viewer, null);
        when(rooms.room(ROOM)).thenReturn(new ChatRooms.Room(ROOM, false, null));

        clock.move(ChatHub.RECHECK);
        hub.tick();

        assertThat(viewer.events).contains(new State(false, YouTubeState.OFF, false));
    }

    static ChatMessage site(String text) {
        return new ChatMessage(UUID.randomUUID().toString(), ChatSource.SITE, "Viewer", null, null, null, Set.of(),
                text, START, null);
    }

    static ChatMessage youtube(String text) {
        return new ChatMessage(ChatMessage.YOUTUBE_PREFIX + UUID.randomUUID(), ChatSource.YOUTUBE, "YouTube viewer",
                null, null, null, Set.of(), text, START, null);
    }

    static final class Viewer implements ChatHub.Listener {
        final List<ChatEvent> events = new ArrayList<>();

        @Override
        public synchronized void deliver(ChatEvent event) {
            events.add(event);
        }

        List<ChatMessage> messages() {
            return events.stream().filter(Messages.class::isInstance).map(Messages.class::cast)
                    .flatMap(messages -> messages.messages().stream()).filter(message -> !message.text().isEmpty())
                    .toList();
        }
    }

    static final class FakeYouTube implements YouTubeChatSource {
        final List<Page> pages = new ArrayList<>();
        final List<@Nullable String> tokens = new ArrayList<>();

        @Override
        public boolean enabled() {
            return true;
        }

        @Override
        public Optional<Broadcast> broadcast(String videoId) {
            return Optional.of(new Broadcast(videoId, true, "chat"));
        }

        @Override
        public Page messages(String liveChatId, @Nullable String pageToken) {
            tokens.add(pageToken);
            return pages.isEmpty()
                    ? new Page(List.of(), List.of(), pageToken, Duration.ZERO, false)
                    : pages.removeFirst();
        }
    }

    static final class MovingClock extends Clock {
        private Instant now = START;

        void move(Duration by) {
            now = now.plus(by);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
