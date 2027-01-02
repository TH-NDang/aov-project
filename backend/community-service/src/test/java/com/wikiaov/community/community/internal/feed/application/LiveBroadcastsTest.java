package com.wikiaov.community.community.internal.feed.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Channel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Video;
import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.RememberedAnswers;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.feed.application.ChannelBook.ListedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.LiveNow;
import com.wikiaov.community.community.internal.feed.application.FeedViews.LiveVideo;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class LiveBroadcastsTest {
    private static final Instant NOW = Instant.parse("2026-12-26T05:00:00Z");

    private final ChannelBook book = mock(ChannelBook.class);
    private final YouTubeSource source = mock(YouTubeSource.class);
    private final YouTubeBudget budget = mock(YouTubeBudget.class);
    private final HeroNames heroNames = mock(HeroNames.class);
    private final ArrayDeque<Runnable> behind = new ArrayDeque<>();
    private final RememberedAnswers stored = new RememberedAnswers();
    private final LiveBroadcasts broadcasts = startedAt(NOW);

    @BeforeEach
    void youTubeAnswers() {
        when(source.dataApi()).thenReturn(true);
        when(budget.spend()).thenReturn(true);
        when(heroNames.heroes()).thenReturn(Optional.empty());
        when(book.people()).thenReturn(List.of());
    }

    @Test
    void theMostFollowedBroadcastComesFirstAndOnesThatEndedAreLeftOut() {
        channels(on("quiet", Broadcast.LIVE), on("crowd", Broadcast.LIVE), on("over", Broadcast.LIVE),
                on("removed", Broadcast.LIVE), on("begun", Broadcast.UPCOMING));
        when(source.videos(anyCollection())).thenReturn(List.of(fact("quiet", Broadcast.LIVE, NOW, 20L),
                fact("crowd", Broadcast.LIVE, NOW, 17_800L), fact("over", null, NOW, null),
                fact("begun", Broadcast.LIVE, NOW, null)));

        assertThat(broadcasts.now().checkedAt()).isNull();

        assertThat(read().live()).extracting(LiveVideo::id).containsExactly("crowd", "quiet", "begun");
        assertThat(broadcasts.now().checkedAt()).isEqualTo(NOW);
    }

    @Test
    void aNewStartShowsWhatWasOnAndSaysHowOldThatIs() {
        channels(on("crowd", Broadcast.LIVE));
        when(source.videos(anyCollection())).thenReturn(List.of(fact("crowd", Broadcast.LIVE, NOW, 17_800L)));
        read();

        var after = startedAt(NOW.plus(Duration.ofHours(2))).now();

        assertThat(after.live()).extracting(LiveVideo::id).containsExactly("crowd");
        assertThat(after.checkedAt()).isEqualTo(NOW);
        assertThat(behind).as("it is read again at once").hasSize(1);
        assertThat(startedAt(NOW.plus(Duration.ofDays(2))).now().live()).as("a day old says nothing of now").isEmpty();
    }

    @Test
    void anAnnouncedBroadcastIsListedWhileItIsDueSoon() {
        channels(on("nextWeek", Broadcast.UPCOMING), on("tonight", Broadcast.UPCOMING),
                on("late", Broadcast.UPCOMING), on("neverCame", Broadcast.UPCOMING),
                on("standingRoom", Broadcast.UPCOMING));
        when(source.videos(anyCollection())).thenReturn(List.of(
                fact("nextWeek", Broadcast.UPCOMING, NOW.plus(Duration.ofDays(6)), null),
                fact("tonight", Broadcast.UPCOMING, NOW.plus(Duration.ofHours(5)), null),
                fact("late", Broadcast.UPCOMING, NOW.minus(Duration.ofMinutes(20)), null),
                fact("neverCame", Broadcast.UPCOMING, NOW.minus(Duration.ofDays(2)), null),
                fact("standingRoom", Broadcast.UPCOMING, NOW.plus(Duration.ofDays(400)), null)));

        assertThat(read().upcoming()).extracting(LiveVideo::id).containsExactly("late", "tonight", "nextWeek");
    }

    @Test
    void recordingsOfTheLastDaysAreKeptButPremieresAreNot() {
        channels(ended("yesterday", 1, 5 * 3600), ended("today", 0, 3600), ended("premiere", 0, 600),
                ended("lastWeek", 7, 5 * 3600), new Video("upload", "Upload", NOW, 5 * 3600, 1L, null, false));

        assertThat(read().ended()).extracting(FeedVideo::id).containsExactly("today", "yesterday");
        verify(source, never()).videos(anyCollection());
    }

    @Test
    void aBroadcastThatEndedSinceItsChannelWasReadIsARecordingAtOnce() {
        channels(on("over", Broadcast.LIVE), on("cutShort", Broadcast.LIVE), on("notReady", Broadcast.LIVE),
                ended("earlier", 1, 3600));
        when(source.videos(anyCollection())).thenReturn(List.of(over("over", 4 * 3600), over("cutShort", 300),
                over("notReady", null)));

        assertThat(read().live()).isEmpty();
        assertThat(broadcasts.now().ended()).extracting(FeedVideo::id).containsExactly("over", "earlier");
        assertThat(broadcasts.now().ended().getFirst().durationSeconds()).isEqualTo(4 * 3600);
    }

    @Test
    void whatTheChannelSaidStandsWhileYouTubeCannotBeAsked() {
        channels(on("live", Broadcast.LIVE), on("soon", Broadcast.UPCOMING));
        when(source.videos(anyCollection())).thenThrow(new Unavailable("Quota.", true, null));

        assertThat(read().live()).extracting(LiveVideo::id).containsExactly("live");
        // When an announced one begins is not known then, so it is not promised.
        assertThat(broadcasts.now().upcoming()).isEmpty();
        verify(budget).exhaust();
    }

    @Test
    void aBroadcastOfAnotherGameIsNotListed() {
        channels(titled("other", "VALORANT with friends", Broadcast.LIVE), titled("ours", "Rank", Broadcast.LIVE));
        when(source.videos(anyCollection())).thenReturn(List.of(fact("ours", Broadcast.LIVE, NOW, 20L)));

        assertThat(read().live()).extracting(LiveVideo::id).containsExactly("ours");
        verify(source).videos(List.of("ours"));
    }

    private LiveBroadcasts startedAt(Instant time) {
        return new LiveBroadcasts(book, source, budget, heroNames, stored, behind::add,
                Clock.fixed(time, ZoneOffset.UTC));
    }

    private LiveNow read() {
        broadcasts.now();
        behind.remove().run();
        return broadcasts.now();
    }

    private void channels(Video... videos) {
        when(book.official()).thenReturn(List.of(new ListedChannel(
                new FeedChannel("UC1", "Garena", null, "https://youtube.com/channel/UC1", true, null, null, null, "VN"),
                new Channel("UC1", "Garena", null, null, null, null, 1L, 1L, "https://youtube.com/channel/UC1",
                        List.of(videos), true))));
    }

    private static Video on(String id, Broadcast broadcast) {
        return titled(id, id, broadcast);
    }

    private static Video titled(String id, String title, Broadcast broadcast) {
        return new Video(id, title, NOW.minus(Duration.ofHours(1)), null, null, broadcast, false);
    }

    private static Video ended(String id, int daysAgo, int seconds) {
        return new Video(id, id, NOW.minus(Duration.ofDays(daysAgo)), seconds, 1L, null, false, true);
    }

    private static VideoFacts over(String id, Integer seconds) {
        return new VideoFacts(id, id, NOW, seconds, 1L, null, "UC1", "Garena", true, null, NOW);
    }

    private static VideoFacts fact(String id, Broadcast broadcast, Instant startedAt, Long watching) {
        return new VideoFacts(id, id, NOW, null, null, broadcast, "UC1", "Garena", true, null, startedAt, watching);
    }
}
