package com.wikiaov.community.community.internal.feed.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.community.internal.application.PageViews.PageCard;
import com.wikiaov.community.community.internal.channels.application.ChannelErrorCode;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Channel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.PageChannel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Video;
import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.channels.application.port.RememberedAnswers;
import com.wikiaov.community.community.internal.domain.PageContent.Kind;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading.HeroName;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.pages.persistence.PageRecord;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import com.wikiaov.community.platform.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;

class CreatorUploadsTest {
    private static final UUID CREATOR = UUID.randomUUID();
    private static final UUID TORO = UUID.randomUUID();
    private static final Instant START = Instant.parse("2026-12-23T12:00:00Z");

    private final PageRepository pages = mock(PageRepository.class);
    private final PageProfiles profiles = mock(PageProfiles.class);
    private final PageChannels channels = mock(PageChannels.class);
    private final HeroNames heroNames = mock(HeroNames.class);
    private final ArrayDeque<Runnable> behind = new ArrayDeque<>();
    private final Ticking clock = new Ticking();
    private final RememberedAnswers stored = new RememberedAnswers();
    private final CreatorUploads uploads = started();

    @BeforeEach
    void oneCreator() {
        var page = mock(PageRecord.class);
        when(page.getId()).thenReturn(CREATOR);
        when(pages.search(anyString(), anyCollection(), anyString(), anyString(), anyString(), anyBoolean(), any()))
                .thenReturn(new PageImpl<>(List.of(page)));
        when(profiles.cards(anyCollection())).thenReturn(Map.of(CREATOR,
                new PageCard(CREATOR, "vux", Kind.PERSON, "VuxGaming", "", false, null, "VN")));
        when(heroNames.heroes()).thenReturn(Optional.of(List.of(new HeroName(TORO, List.of("Toro")))));
        when(channels.channels(anyList())).thenReturn(List.of(new PageChannel(CREATOR, "https://youtube.com/@vux",
                new Channel("UC1", "Vux", "@vux", null, "https://yt3.ggpht.com/vux", null, 1L, 2L,
                        "https://www.youtube.com/channel/UC1", List.of(
                                new Video("long", "Toro đi rừng", START, 600, 5L, null, false),
                                new Video("short", "Zata", START, 30, 5L, null, true),
                                new Video("soon", "Sắp chiếu", START, null, null, Broadcast.UPCOMING, false)),
                        true))));
    }

    @Test
    void readersNeverWaitAndGetTheUploadsOnceRead() {
        assertThat(uploads.videos()).isEmpty();
        assertThat(uploads.videos()).isEmpty();
        assertThat(behind).hasSize(1);

        behind.poll().run();

        assertThat(uploads.videos()).extracting(FeedVideo::id).containsExactly("long", "short");
        var video = uploads.videos().get(0);
        assertThat(video.form()).isEqualTo(VideoForm.VIDEO);
        assertThat(video.subjects()).containsExactly("hero:" + TORO);
        assertThat(video.channel().name()).isEqualTo("VuxGaming");
        assertThat(video.channel().avatarUrl()).isEqualTo("https://yt3.ggpht.com/vux");
        assertThat(video.channel().pageCode()).isEqualTo("vux");
        assertThat(video.channel().region()).isEqualTo("VN");
        assertThat(video.channel().official()).isFalse();
        assertThat(uploads.videos().get(1).form()).isEqualTo(VideoForm.SHORT);
        assertThat(behind).isEmpty();
    }

    @Test
    void anOldListIsAnsweredWhileANewOneIsReadAndAFailureKeepsIt() {
        uploads.videos();
        behind.poll().run();
        clock.now = START.plus(CreatorUploads.KEPT).plusSeconds(1);
        when(channels.channels(anyList())).thenThrow(new ApiException(ChannelErrorCode.CHANNEL_UNAVAILABLE, "Off."));

        assertThat(uploads.videos()).hasSize(2);
        behind.poll().run();

        assertThat(uploads.videos()).hasSize(2);
        assertThat(behind).isEmpty();
        verify(channels, times(2)).channels(anyList());
    }

    @Test
    void aNewStartGoesOnWithTheUploadsReadBeforeIt() {
        uploads.videos();
        behind.poll().run();

        assertThat(started().videos()).isEqualTo(uploads.videos()).hasSize(2);
        assertThat(behind).isEmpty();

        clock.now = START.plus(CreatorUploads.KEPT).plusSeconds(1);
        assertThat(started().videos()).hasSize(2);
        assertThat(behind).hasSize(1);
    }

    @Test
    void theUploadsAreKnownOnceTheyWereReadByThisStartOrOneBeforeIt() {
        assertThat(uploads.known()).isFalse();
        behind.poll().run();

        assertThat(uploads.known()).isTrue();
        assertThat(started().known()).isTrue();
    }

    @Test
    void aVideoKeepsTheHeroesItNamedWhileTheWikiCannotBeAsked() {
        uploads.videos();
        behind.poll().run();
        clock.now = START.plus(CreatorUploads.KEPT).plusSeconds(1);
        when(heroNames.heroes()).thenReturn(Optional.empty());

        uploads.videos();
        behind.poll().run();

        assertThat(uploads.videos()).extracting(FeedVideo::subjects).containsExactly(List.of("hero:" + TORO),
                List.of());
    }

    private CreatorUploads started() {
        return new CreatorUploads(new ChannelBook(pages, profiles, channels), heroNames, stored, behind::add, clock);
    }

    private static final class Ticking extends Clock {
        private Instant now = START;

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
