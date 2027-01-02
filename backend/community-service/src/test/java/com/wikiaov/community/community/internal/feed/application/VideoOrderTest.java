package com.wikiaov.community.community.internal.feed.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class VideoOrderTest {
    private static final Instant NOW = Instant.parse("2026-12-23T12:00:00Z");

    @Test
    void bothSourcesBecomeOneListWithEachVideoOnce() {
        var official = List.of(video("one", "garena", 3, "Skin"), video("two", "garena", 1, "Patch"));
        var creators = List.of(video("three", "vux", 2, "Zata"), video("two", "other", 1, "Copy"));

        var merged = VideoOrder.merged(official, creators);

        assertThat(merged).extracting(FeedVideo::id).containsExactly("two", "three", "one");
        assertThat(merged.get(0).channel().id()).isEqualTo("garena");
    }

    @Test
    void aChannelsVideosStandADayApart() {
        var list = List.of(video("a", "vux", 1, "1"), video("b", "tng", 2, "2"), video("c", "vux", 10, "3"),
                video("d", "vux", 25, "4"), video("e", "vux", 40, "5"));

        assertThat(VideoOrder.spaced(list)).extracting(FeedVideo::id).containsExactly("a", "b", "d");
    }

    @Test
    void theShowComesNextThenTheHeroThenTheChannel() {
        var watched = video("now", "esports", 48, "Toro | Góc nhìn tuyển thủ #7", "hero:toro");
        var candidates = List.of(watched, video("fresh", "vux", 1, "Zata"),
                video("channel", "esports", 90, "Highlight"), video("hero", "tng", 200, "Toro đi rừng", "hero:toro"),
                video("show", "esports", 400, "Billow | Góc nhìn tuyển thủ #6"));

        assertThat(VideoOrder.next(watched, candidates, NOW, 6)).extracting(FeedVideo::id)
                .containsExactly("show", "hero", "fresh", "channel");
    }

    @Test
    void oneChannelFillsHalfTheListWhileOthersHaveVideos() {
        var watched = video("now", "esports", 5, "Watched");
        var candidates = new ArrayList<FeedVideo>();
        for (int count = 0; count < 6; count++) {
            candidates.add(video("mine" + count, "esports", count, "Mine"));
        }
        candidates.add(video("other", "vux", 500, "Old"));

        assertThat(VideoOrder.next(watched, candidates, NOW, 4)).extracting(FeedVideo::id)
                .containsExactly("mine0", "mine1", "other", "mine2");
    }

    @Test
    void newVideosOfTheSameRegionComeBeforeNewerOnesOfAnother() {
        var watched = of("TH", video("now", "erez", 5, "Watched"));
        var candidates = List.of(of("TW", video("taiwan", "xcen", 1, "Rank")),
                of("TH", video("thai", "qq", 90, "Live")),
                of("TW", video("hero", "kai", 900, "Toro", "hero:toro")));

        assertThat(VideoOrder.next(watched, candidates, NOW, 3)).extracting(FeedVideo::id)
                .containsExactly("thai", "taiwan", "hero");
        assertThat(VideoOrder.next(of("TH", video("now", "erez", 5, "Toro", "hero:toro")), candidates, NOW, 1))
                .extracting(FeedVideo::id).containsExactly("hero");
    }

    @Test
    void everyChannelIsPickedOnceWithItsNewestVideo() {
        var list = List.of(video("a", "qq", 1, "1"), video("b", "erez", 2, "2"), video("c", "qq", 3, "3"));

        assertThat(VideoOrder.picks(list, NOW)).extracting(FeedVideo::id).containsExactly("a", "b");
    }

    @Test
    void aChannelSilentForHalfAYearIsNotPicked() {
        var list = List.of(video("a", "qq", 179 * 24, "1"), video("b", "almond", 181 * 24, "2"));

        assertThat(VideoOrder.picks(list, NOW)).extracting(FeedVideo::id).containsExactly("a");
    }

    @Test
    void aLongRecordingGivesWayToARecentVideoThatNamesAHero() {
        var list = List.of(recording("stream", "qq", 1, "Rank"), video("hero", "qq", 50, "Toro", "hero:toro"),
                recording("only", "erez", 60, "Rank"), recording("named", "kai", 70, "Zata", "hero:zata"),
                video("old", "erez", 200, "Toro", "hero:toro"));

        assertThat(VideoOrder.picks(list, NOW)).extracting(FeedVideo::id).containsExactly("hero", "only", "named");
    }

    private static FeedVideo video(String id, String channel, int hoursAgo, String title, String... subjects) {
        return new FeedVideo(id, VideoForm.VIDEO, title, NOW.minus(Duration.ofHours(hoursAgo)), 600, 10L, null,
                List.of(subjects), channel(channel, null));
    }

    private static FeedVideo recording(String id, String channel, int hoursAgo, String title, String... subjects) {
        return new FeedVideo(id, VideoForm.VIDEO, title, NOW.minus(Duration.ofHours(hoursAgo)), 5 * 3600, 10L, null,
                List.of(subjects), channel(channel, null));
    }

    private static FeedVideo of(String region, FeedVideo video) {
        return new FeedVideo(video.id(), video.form(), video.title(), video.publishedAt(), video.durationSeconds(),
                video.viewCount(), null, video.subjects(), channel(video.channel().id(), region));
    }

    private static FeedChannel channel(String id, String region) {
        return new FeedChannel(id, id, null, "https://youtube.com/" + id, false, null, null, null, region);
    }
}
