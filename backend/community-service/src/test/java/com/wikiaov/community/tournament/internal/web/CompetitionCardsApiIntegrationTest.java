package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The two answers kept in memory follow what is published and withdrawn. */
@CommunityApplicationTest
class CompetitionCardsApiIntegrationTest {
    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;

    @BeforeEach
    void setUp() {
        api = new ApiCalls(mvc, json);
    }

    @Test
    void theCardsHoldEveryPublishedCompetition() throws Exception {
        var draft = CompetitionFixture.draft(api);
        var first = CompetitionFixture.published(api);
        assertThat(cards()).contains(first.id()).doesNotContain(draft.id());
        assertThat(api.send(get(ROOT + "/competitions/cards"), null, 200).path("items"))
                .allSatisfy(card -> assertThat(card.path("entrantCount").asInt())
                        .isGreaterThanOrEqualTo(card.path("content").path("plan").path("entrants").size()));

        var second = CompetitionFixture.published(api);
        assertThat(cards()).contains(first.id(), second.id());

        first.withdraw();
        assertThat(cards()).contains(second.id()).doesNotContain(first.id());
    }

    @Test
    void theSceneHoldsTheTeamsOfCompetitionsNotLongOver() throws Exception {
        var competition = CompetitionFixture.published(api);

        var scene = api.send(get(ROOT + "/competitions/scene"), null, 200);

        assertThat(ids(scene.path("teams"))).contains(competition.team("BLUE"), competition.team("RED"));
        assertThat(scene.path("resting").asLong()).isNotNegative();
        assertThat(scene.path("since").asString()).isNotBlank();

        competition.withdraw();
        assertThat(ids(api.send(get(ROOT + "/competitions/scene"), null, 200).path("teams")))
                .doesNotContain(competition.team("BLUE"));
    }

    private Iterable<String> cards() throws Exception {
        return ids(api.send(get(ROOT + "/competitions/cards"), null, 200).path("items"));
    }

    private static Iterable<String> ids(JsonNode items) {
        return StreamSupport.stream(items.spliterator(), false).map(item -> item.path("id").asString()).toList();
    }
}
