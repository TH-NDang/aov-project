package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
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
    void anAnnouncedEventIsReadBeforeItsTeamsAndFormatAreKnown() throws Exception {
        String name = "Announced " + UUID.randomUUID();
        String id = editor(post(ADMIN + "/tournaments"), Map.of("content",
                Map.of("code", "announced-" + UUID.randomUUID(), "name", name, "region", "VN", "status", "ANNOUNCED",
                        "expectedFrom", "2027-02", "expectedUntil", "2027-04", "division", "WOMEN")),
                200)
                .path("id").asString();
        var unsourced = editor(put(ADMIN + "/competitions/" + id), Map.of("version", 0, "content", Map.of()), 200);
        editor(post(ADMIN + "/competitions/" + id + "/publish"), version(unsourced), 400);
        var sourced = editor(put(ADMIN + "/competitions/" + id), Map.of("version", unsourced.path("version").asLong(),
                "content", Map.of("sourceUrl", "https://example.com/roadmap")), 200);
        editor(post(ADMIN + "/competitions/" + id + "/publish"), version(sourced), 200);

        var read = api.send(get(ROOT + "/competitions/" + id), null, 200).path("content");
        assertThat(read.path("tournament").path("expectedFrom").asString()).isEqualTo("2027-02");
        assertThat(read.path("tournament").path("expectedUntil").asString()).isEqualTo("2027-04");
        assertThat(read.path("tournament").path("division").asString()).isEqualTo("WOMEN");
        assertThat(read.path("plan").path("entrants")).isEmpty();
        assertThat(cards()).contains(id);
        assertThat(ids(api.send(get(ROOT + "/competitions").param("detail", "LIST"), null, 200).path("items")))
                .contains(id);
        api.send(get(ROOT + "/competitions/scene"), null, 200);
        api.send(get(ROOT + "/competitions/" + id + "/statistics"), null, 200);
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

    private JsonNode editor(MockHttpServletRequestBuilder request, Object body, int status) throws Exception {
        return api.send(ApiCalls.as(request, "editor", "tournament:read", "tournament:write", "tournament:publish"),
                body, status);
    }

    private static Map<String, Long> version(JsonNode plan) {
        return Map.of("version", plan.path("version").asLong());
    }

    private Iterable<String> cards() throws Exception {
        return ids(api.send(get(ROOT + "/competitions/cards"), null, 200).path("items"));
    }

    private static Iterable<String> ids(JsonNode items) {
        return StreamSupport.stream(items.spliterator(), false).map(item -> item.path("id").asString()).toList();
    }
}
