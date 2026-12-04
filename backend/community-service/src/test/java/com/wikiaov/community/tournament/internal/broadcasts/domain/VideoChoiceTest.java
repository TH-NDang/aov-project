package com.wikiaov.community.tournament.internal.broadcasts.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Kind;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Placement;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Video;
import com.wikiaov.community.tournament.internal.broadcasts.domain.VideoChoice.Change;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.VideoLink;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class VideoChoiceTest {
    static final String DAY = "https://www.youtube.com/watch?v=FUzu1kNldrA&t=24716s";
    static final Video STREAM = new Video(DAY, "FUzu1kNldrA", "VN", Kind.DAY, true);
    static final Video VOD = new Video("https://www.youtube.com/watch?v=SCVSZ9Pwe4w", "SCVSZ9Pwe4w", "VN", Kind.MATCH,
            true);

    @Test
    void aMatchWithOnlyItsWikiPageTakesTheVideo() {
        var update = VideoChoice.decide("https://liquipedia.net/honorofkings/AIC/2026", List.of(), placement(STREAM));

        assertThat(update).hasValueSatisfying(value -> {
            assertThat(value.change()).isEqualTo(Change.ADDED);
            assertThat(value.sourceUrl()).isEqualTo(DAY);
            assertThat(value.otherVideos()).isEmpty();
        });
    }

    @Test
    void theStreamOfTheDayGivesWayToTheVideoOfTheMatchAndStaysBesideIt() {
        var update = VideoChoice.decide(DAY, List.of(), placement(VOD));

        assertThat(update).hasValueSatisfying(value -> {
            assertThat(value.change()).isEqualTo(Change.UPGRADED);
            assertThat(value.sourceUrl()).isEqualTo(VOD.url());
            assertThat(value.otherVideos()).containsExactly(new VideoLink(DAY, "VN"));
        });
    }

    @Test
    void aVideoAnEditorChoseStays() {
        assertThat(VideoChoice.decide("https://www.youtube.com/watch?v=abcdefghijk", List.of(), placement(VOD)))
                .isEmpty();
        assertThat(VideoChoice.decide(VOD.url(), List.of(), placement(VOD))).isEmpty();
    }

    @Test
    void youtubeIdsOfEveryLinkShape() {
        assertThat(VideoChoice.youtubeId("https://youtu.be/WHIPN4k_7kY?t=2215")).contains("WHIPN4k_7kY");
        assertThat(VideoChoice.youtubeId("https://www.youtube.com/watch?v=FUzu1kNldrA&t=5s")).contains("FUzu1kNldrA");
        assertThat(VideoChoice.youtubeId("https://www.youtube.com/live/FUzu1kNldrA")).contains("FUzu1kNldrA");
        assertThat(VideoChoice.youtubeId("https://liquipedia.net/x")).isEmpty();
    }

    private static Placement placement(Video main) {
        return new Placement(0, "m", UUID.randomUUID(), UUID.randomUUID(), false, false, main, List.of(),
                Set.of("FUzu1kNldrA"));
    }
}
