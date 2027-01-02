package com.wikiaov.community.community.internal.feed.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Channel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Video;
import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.RememberedAnswers;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Upload;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.UploadPage;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.feed.application.ChannelBook.ListedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.ChannelScope;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRecord;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class OfficialUploadsTest {
    private static final Instant NOW = Instant.parse("2026-12-26T05:00:00Z");

    private final ChannelBook book = mock(ChannelBook.class);
    private final VideoChannelRepository library = mock(VideoChannelRepository.class);
    private final YouTubeSource source = mock(YouTubeSource.class);
    private final YouTubeBudget budget = mock(YouTubeBudget.class);
    private final HeroNames heroNames = mock(HeroNames.class);
    private final ArrayDeque<Runnable> behind = new ArrayDeque<>();
    private final RememberedAnswers stored = new RememberedAnswers();
    private final OfficialUploads uploads = started();

    @BeforeEach
    void threeChannels() {
        when(book.official()).thenReturn(List.of(channel("UCthai", "TH", 900L, NOW),
                channel("UCviet", "VN", 5_000L, NOW),
                channel("UCgone", "PK", 9_000L, NOW.minus(Duration.ofDays(400)))));
        var held = mock(VideoChannelRecord.class);
        when(held.getChannelId()).thenReturn("UCviet");
        when(held.getScope()).thenReturn(ChannelScope.ALL);
        // The library holds only the players' views of this one, so its other videos are still read here.
        var partly = mock(VideoChannelRecord.class);
        when(partly.getChannelId()).thenReturn("UCthai");
        when(partly.getScope()).thenReturn(ChannelScope.PLAYER_VIEW);
        when(library.findAllByOrderByDisplayOrderAscTitleAsc()).thenReturn(List.of(held, partly));
        when(heroNames.heroes()).thenReturn(Optional.empty());
        when(source.dataApi()).thenReturn(true);
        when(source.playlist(eq("UULFthai"), any(), anyInt())).thenReturn(page("long"));
        when(source.playlist(eq("UUSHthai"), any(), anyInt())).thenReturn(page("short", "private"));
        when(source.videos(anyCollection())).thenReturn(List.of(
                new VideoFacts("long", "Highlight", NOW, 600, 10L, null),
                new VideoFacts("short", "Clip", NOW, 30, 10L, null)));
    }

    @Test
    void onlyChannelsOutsideTheLibraryAreReadAndStoppedOnesAreLeftOut() {
        when(budget.spend(OfficialUploads.KEEP_FREE)).thenReturn(true);

        read();

        assertThat(uploads.channels()).extracting(row -> row.channel().id()).containsExactly("UCviet", "UCthai");
        assertThat(uploads.videos()).extracting(FeedVideo::id).containsExactly("long", "short");
        assertThat(uploads.videos()).extracting(FeedVideo::form).containsExactly(VideoForm.VIDEO, VideoForm.SHORT);
        assertThat(uploads.videos()).extracting(video -> video.channel().region()).containsOnly("TH");
        verify(source, never()).playlist(startsWith("UULFviet"), any(), anyInt());
        verify(source, never()).playlist(startsWith("UULFgone"), any(), anyInt());
    }

    @Test
    void theChannelsAreKnownEvenWhenTheQuotaLeavesNoVideos() {
        when(budget.spend(OfficialUploads.KEEP_FREE)).thenReturn(false);

        read();

        assertThat(uploads.channels()).hasSize(2);
        assertThat(uploads.videos()).isEmpty();
        verify(source, never()).playlist(anyString(), any(), anyInt());
    }

    @Test
    void aNewStartShowsTheChannelsAndVideosReadBefore() {
        when(budget.spend(OfficialUploads.KEEP_FREE)).thenReturn(true);
        read();

        var after = started();

        assertThat(after.channels()).isEqualTo(uploads.channels()).hasSize(2);
        assertThat(after.videos()).isEqualTo(uploads.videos()).hasSize(2);
        assertThat(behind).isEmpty();
    }

    private OfficialUploads started() {
        return new OfficialUploads(book, library, source, budget, heroNames, stored, behind::add,
                Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private void read() {
        uploads.channels();
        behind.remove().run();
    }

    private static Optional<UploadPage> page(String... ids) {
        return Optional.of(new UploadPage(
                List.of(ids).stream().map(id -> new Upload(id, id, NOW, null, false)).toList(), null));
    }

    private static ListedChannel channel(String id, String region, Long subscribers, Instant latest) {
        return new ListedChannel(new FeedChannel(id, id, null, "https://youtube.com/channel/" + id, true, null, null,
                null, region),
                new Channel(id, id, null, null, null, null, subscribers, 1L, "https://youtube.com/channel/" + id,
                        List.of(new Video("last", "Last", latest, 600, 1L, null, false)), true));
    }
}
