package com.wikiaov.community.community.internal.channels.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Video;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class ChannelViewsTest {
    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void readersAreToldWhichVideoIsAboutAnotherGame() {
        var video = new Video("a", "SGP Jiro | FIFA 16/09", Instant.EPOCH, 60, 1L, null, false);

        assertThat(json.valueToTree(video).path("otherGame").asBoolean()).isTrue();
    }

    @Test
    void anAnswerKeptBeforeTheMarkExistedStillTellsIt() {
        var kept = """
            {"id":"a","title":"Live HOK Day 12","publishedAt":"2023-10-17T00:00:00Z","durationSeconds":60,
             "viewCount":1,"broadcast":null,"shortForm":false,"streamed":true}""";

        var video = json.readValue(kept, Video.class);

        assertThat(video.otherGame()).isTrue();
        assertThat(json.readValue(json.writeValueAsString(video), Video.class)).isEqualTo(video);
    }
}
