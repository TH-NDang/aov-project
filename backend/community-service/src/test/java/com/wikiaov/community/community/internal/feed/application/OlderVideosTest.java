package com.wikiaov.community.community.internal.feed.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class OlderVideosTest {
    private static final String ID = "CCCCCCCCCCC";
    private static final Instant NOW = Instant.parse("2026-12-28T05:00:00Z");
    private static final FeedChannel THAI = new FeedChannel("UCthai", "RoV Thailand", null,
            "https://youtube.com/channel/UCthai", true, null, "garena-rov-thailand", null, "TH");

    private final YouTubeSource source = mock(YouTubeSource.class);
    private final YouTubeBudget budget = mock(YouTubeBudget.class);
    private final HeroNames heroNames = mock(HeroNames.class);
    private final OlderVideos older = new OlderVideos(source, budget, heroNames, Runnable::run);

    @BeforeEach
    void youTubeAnswers() {
        when(source.dataApi()).thenReturn(true);
        when(budget.spend(anyInt())).thenReturn(true);
        when(heroNames.heroes()).thenReturn(Optional.empty());
    }

    @Test
    void aVideoOfAChannelOfTheSiteIsFoundAndAskedForOnce() {
        published("UCthai", 600);

        assertThat(find()).get().extracting(FeedVideo::form, FeedVideo::channel).containsExactly(VideoForm.VIDEO, THAI);
        assertThat(find()).isPresent();
        verify(source, times(1)).videos(List.of(ID));
        verify(source, never()).holds(anyString(), anyString());
    }

    @Test
    void aVideoOfAnotherChannelIsNotFound() {
        published("UCother", 600);

        assertThat(find()).isEmpty();
    }

    @Test
    void aBriefVideoIsAShortWhenTheChannelListsItAsOne() {
        published("UCthai", 45);
        when(source.holds("UUSHthai", ID)).thenReturn(true);

        assertThat(find()).get().extracting(FeedVideo::form).isEqualTo(VideoForm.SHORT);
    }

    @Test
    void aFailureIsNotKeptAndAnEmptyShareAsksNothing() {
        when(source.videos(List.of(ID))).thenThrow(new Unavailable("down", false, null));
        assertThat(find()).isEmpty();

        when(budget.spend(anyInt())).thenReturn(false);
        assertThat(find()).isEmpty();
        verify(source, times(1)).videos(List.of(ID));
    }

    @Test
    void whatIsNoIdOfAVideoIsNotAskedFor() {
        assertThat(older.find("not-an-id", Map::of)).isEmpty();
        verify(source, never()).videos(List.of("not-an-id"));
    }

    private Optional<FeedVideo> find() {
        return older.find(ID, () -> Map.of(THAI.id(), THAI));
    }

    private void published(String channelId, int seconds) {
        when(source.videos(List.of(ID))).thenReturn(
                List.of(new VideoFacts(ID, "Final", NOW, seconds, 10L, null, channelId, "Channel", false)));
    }
}
