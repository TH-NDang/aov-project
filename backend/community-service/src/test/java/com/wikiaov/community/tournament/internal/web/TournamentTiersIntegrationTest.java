package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import com.wikiaov.community.tournament.internal.tiers.application.TierUpdates;
import java.util.Map;
import java.util.function.Consumer;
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
import tools.jackson.databind.node.ObjectNode;

/** The tier of a tournament follows what is published of it, unless an editor pinned one (ADR-078). */
@CommunityApplicationTest
class TournamentTiersIntegrationTest {
    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    TierUpdates tiers;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;
    private CompetitionFixture league;

    @BeforeEach
    void aFinishedLeagueWithoutAnyTeamKnownAbroad() throws Exception {
        api = new ApiCalls(mvc, json);
        league = CompetitionFixture.draft(api);
        change(content -> content.put("tier", "S").put("status", "FINISHED").put("competitionType", "LEAGUE")
                .put("startsOn", "2016-02-01").put("endsOn", "2016-04-01"));
    }

    @Test
    void thePublishedTierIsWorkedOutAndExplained() throws Exception {
        league.publish();
        assertThat(published().path("content").path("tournament").path("tier").asString()).isEqualTo("S");
        assertThat(published().path("tierAssessment").isNull()).isTrue();

        tiers.run();

        var read = published();
        assertThat(read.path("content").path("tournament").path("tier").asString()).isEqualTo("D");
        assertThat(tournament().path("tier").asString()).isEqualTo("D");
        assertThat(card().path("content").path("tournament").path("tier").asString()).isEqualTo("D");
        var score = read.path("tierAssessment").path("score");
        assertThat(score.path("tier").asString()).isEqualTo("D");
        assertThat(score.path("facts").path("role").asString()).isEqualTo("SECOND_LEAGUE");
        assertThat(score.path("facts").path("teams").asInt()).isEqualTo(2);
        assertThat(score.path("parts").size()).isEqualTo(6);
    }

    @Test
    void anEditorWithTheTournamentOpenStillSavesAndTheTierStays() throws Exception {
        league.publish();
        var open = read();
        tiers.run();

        ((ObjectNode) open.path("content")).put("note", "Written while the tier moved");
        save(open);

        assertThat(tournament().path("note").asString()).isEqualTo("Written while the tier moved");
        assertThat(tournament().path("tier").asString()).isEqualTo("D");
    }

    @Test
    void aPinnedTierStandsAgainstThePointsUntilItIsTakenOff() throws Exception {
        league.publish();
        tiers.run();

        change(content -> content.set("tierPin",
                json.valueToTree(Map.of("tier", "A", "reason", "The only league of its year"))));
        assertThat(tournament().path("tier").asString()).isEqualTo("A");
        league.publishAgain();
        tiers.run();
        assertThat(published().path("content").path("tournament").path("tier").asString()).isEqualTo("A");
        assertThat(published().path("tierAssessment").path("score").path("tier").asString()).isEqualTo("D");

        change(content -> content.remove("tierPin"));
        assertThat(tournament().path("tier").asString()).isEqualTo("D");
    }

    @Test
    void aPinWithoutAReasonIsRefused() throws Exception {
        var open = read();
        ((ObjectNode) open.path("content")).set("tierPin", json.valueToTree(Map.of("tier", "A")));

        api.send(editor(put(ADMIN + "/tournaments/" + league.id())),
                Map.of("version", open.path("version").asLong(), "content", open.path("content")), 400);
    }

    @Test
    void aCancelledTournamentIsKeptAndCounted() throws Exception {
        change(content -> content.put("status", "CANCELLED"));
        league.publish();

        tiers.run();

        var score = published().path("tierAssessment").path("score");
        assertThat(score.path("facts").path("cancelled").asBoolean()).isTrue();
        assertThat(score.path("points").asDouble()).isZero();
    }

    @Test
    void aWithdrawnTournamentLosesItsPoints() throws Exception {
        league.publish();
        tiers.run();
        league.withdraw();
        tiers.run();

        assertThat(api.send(editor(get(ADMIN + "/competitions/" + league.id())), null, 200).path("tierAssessment")
                .isNull()).isTrue();
        change(content -> content.put("tier", "B"));
        assertThat(tournament().path("tier").asString()).isEqualTo("B");
    }

    @Test
    void editorsReadEveryRuleTiersWereWorkedOutBy() throws Exception {
        league.publish();
        tiers.run();

        var rules = api.send(editor(get(ADMIN + "/tournament-tiers/rules")), null, 200);

        assertThat(rules.get(0).path("method").asString()).isEqualTo("POINTS");
        assertThat(rules.get(0).path("rules").path("floors").path("S").asInt()).isEqualTo(85);
        assertThat(rules.get(0).path("rules").path("usual").path("draftRule").asString()).isEqualTo("GLOBAL");
        assertThat(rules.get(rules.size() - 2).path("method").asString()).isEqualTo("ROUTE");
        assertThat(rules.get(rules.size() - 1).path("method").asString()).isEqualTo("SOURCE");
        assertThat(rules.get(rules.size() - 1).path("appliedAt").isNull()).isTrue();
        api.send(ApiCalls.as(get(ADMIN + "/tournament-tiers/rules"), "reader"), null, 403);
    }

    private void change(Consumer<ObjectNode> edit) throws Exception {
        var open = read();
        edit.accept((ObjectNode) open.path("content"));
        save(open);
    }

    private void save(JsonNode open) throws Exception {
        api.send(editor(put(ADMIN + "/tournaments/" + league.id())),
                Map.of("version", open.path("version").asLong(), "content", open.path("content")), 200);
    }

    private JsonNode read() throws Exception {
        return api.send(editor(get(ADMIN + "/tournaments/" + league.id())), null, 200);
    }

    private JsonNode tournament() throws Exception {
        return read().path("content");
    }

    private JsonNode published() throws Exception {
        return api.send(get(ROOT + "/competitions/" + league.id()), null, 200);
    }

    private JsonNode card() throws Exception {
        var cards = api.send(get(ROOT + "/competitions/cards"), null, 200).path("items");

        return StreamSupport.stream(cards.spliterator(), false)
                .filter(card -> card.path("id").asString().equals(league.id())).findFirst().orElseThrow();
    }

    private static MockHttpServletRequestBuilder editor(MockHttpServletRequestBuilder request) {
        return ApiCalls.as(request, "editor", "tournament:read", "tournament:write", "tournament:publish");
    }
}
