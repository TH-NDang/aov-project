package com.wikiaov.community.community.internal.channels.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.community.internal.channels.application.port.KeptAnswers;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.ChannelFacts;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** What was read from YouTube outlives the running service (ADR-098). */
@CommunityApplicationTest
class StoredAnswersIntegrationTest {
    private static final Instant NOW = Instant.parse("2026-12-28T10:00:00Z");

    @Autowired
    KeptAnswers answers;
    @Autowired
    JdbcTemplate jdbc;
    @MockitoBean
    JwtDecoder decoder;

    private final String name = "channels/" + UUID.randomUUID();

    @Test
    void theNewestReadingIsTheOneKept() {
        answers.keep(name, facts("First"), NOW);
        answers.keep(name, facts("Second"), NOW.plusSeconds(60));
        answers.keep(name, facts("Late to arrive"), NOW.plusSeconds(30));

        var last = answers.last(name, ChannelFacts.class).orElseThrow();

        assertThat(last.answer()).isEqualTo(facts("Second"));
        assertThat(last.readAt()).isEqualTo(NOW.plusSeconds(60));
    }

    @Test
    void anAnswerOfAnotherShapeCountsAsNone() {
        answers.keep(name, facts("Kept"), NOW);
        jdbc.update("UPDATE community.kept_youtube_answer SET answer = '[1, 2]' WHERE name = ?", name);

        assertThat(answers.last(name, ChannelFacts.class)).isEmpty();
        assertThat(answers.last("channels/never-read", ChannelFacts.class)).isEmpty();
    }

    private static ChannelFacts facts(String title) {
        return new ChannelFacts("UC1", title, "@one", null, "https://yt3.ggpht.com/one", null, 5L, null);
    }
}
