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

    private static FeedVideo video(String id, String channel, int hoursAgo, String title, String... subjects) {
        return new FeedVideo(id, VideoForm.VIDEO, title, NOW.minus(Duration.ofHours(hoursAgo)), 600, 10L, null,
                List.of(subjects), new FeedChannel(channel, channel, null, "https://youtube.com/" + channel, false,
                        null, null, null));
    }
}
