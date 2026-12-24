package com.wikiaov.community.community.internal.feed.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class VideoSeriesTest {
    @Test
    void episodesOfOneShowShareThePartThatNamesIt() {
        var seventh = VideoSeries.of("“BÒ ĐIÊN” TORO CÂN TẤT! | GÓC NHÌN TUYỂN THỦ #7");

        assertThat(seventh.sameAs(VideoSeries.of("Góc nhìn tuyển thủ #6 | Điên cuồng săn đuổi"))).isTrue();
        assertThat(seventh.sameAs(VideoSeries.of("Toro cân tất, góc nhìn tuyển thủ"))).isFalse();
        assertThat(VideoSeries.of("👑 G.O.A.T OF THE GOATS | BÂNG").sameAs(
                VideoSeries.of("👑 G.O.A.T OF THE GOATS | NUNU"))).isTrue();
    }

    @Test
    void theGamesNameAndShortTagsNameNoShow() {
        assertThat(VideoSeries.of("Tướng mới | Liên Quân Mobile").sameAs(
                VideoSeries.of("Trang phục mới | Liên Quân Mobile"))).isFalse();
        assertThat(VideoSeries.of("Trận 1 | FS").sameAs(VideoSeries.of("Trận hai | FS"))).isFalse();
    }
}
