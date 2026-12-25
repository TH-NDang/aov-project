package com.wikiaov.community.tournament.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.VideoLink;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class VideoLinksTest {
    static final String OFFICIAL = "https://www.youtube.com/watch?v=Xq19Mkao8DA";
    static final String RESTREAM = "https://www.youtube.com/watch?v=ufF8S3MZMeY";

    @Test
    void aReStreamBesideTheOfficialVideoIsKept() {
        var links = List.of(new VideoLink(RESTREAM, "Bình luận tiếng Việt"));

        assertThat(VideoLinks.problems(OFFICIAL, links)).isEmpty();
        assertThat(VideoLinks.problems(null, links)).isEmpty();
    }

    @Test
    void theVideoTheTimeMarksReferToIsNotRepeatedAmongTheOthers() {
        assertThat(VideoLinks.problems(OFFICIAL, List.of(new VideoLink(OFFICIAL, null))))
                .containsExactly("otherVideos.duplicate");
        assertThat(VideoLinks.problems(OFFICIAL, List.of(new VideoLink(RESTREAM, null), new VideoLink(RESTREAM, "x"))))
                .containsExactly("otherVideos.duplicate");
    }

    @Test
    void eachLinkIsAnAbsoluteWebAddress() {
        assertThat(VideoLinks.problems(OFFICIAL, List.of(new VideoLink(" ", null))))
                .containsExactly("otherVideos.url");
        assertThat(VideoLinks.problems(OFFICIAL, List.of(new VideoLink("javascript:alert(1)", null))))
                .containsExactly("otherVideos.url");
    }

    @Test
    void labelsAndListsHaveALength() {
        var label = "x".repeat(VideoLinks.MAX_LABEL + 1);
        assertThat(VideoLinks.problems(OFFICIAL, List.of(new VideoLink(RESTREAM, label))))
                .containsExactly("otherVideos.label");

        var many = IntStream.rangeClosed(1, VideoLinks.MAX_LINKS + 1)
                .mapToObj(index -> new VideoLink("https://example.com/" + index, null)).toList();
        assertThat(VideoLinks.problems(OFFICIAL, many)).containsExactly("otherVideos.maximum");
    }

    @Test
    void aBlankLabelIsNone() {
        assertThat(new VideoLink(" " + RESTREAM + " ", "  ")).isEqualTo(new VideoLink(RESTREAM, null));
    }

    @Test
    void aPageAboutTheMatchIsNoVideo() {
        assertThat(VideoLinks.playable(OFFICIAL)).isTrue();
        assertThat(VideoLinks.playable("https://youtu.be/abcdefghijk?t=30")).isTrue();
        assertThat(VideoLinks.playable("https://www.facebook.com/watch/?v=1")).isTrue();
        assertThat(VideoLinks.playable("https://liquipedia.net/honorofkings/RoV_Pro_League")).isFalse();
        assertThat(VideoLinks.playable("https://notyoutube.com/watch?v=abcdefghijk")).isFalse();
        assertThat(VideoLinks.playable(null)).isFalse();
        assertThat(VideoLinks.playable("")).isFalse();
    }
}
