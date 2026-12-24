package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.anyBoolean;
import static org.mockito.Mockito.anyString;
import static org.mockito.Mockito.nullable;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ResolvedContext;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** What to expect of a match, from the published games before it (ADR-077). */
@CommunityApplicationTest
class MatchForecastApiIntegrationTest {
    private static final Instant FIRST_DAY = Instant.parse("2026-03-01T10:00:00Z");
    private static final Instant SECOND_DAY = Instant.parse("2026-03-02T10:00:00Z");
    private static final Instant THIRD_DAY = Instant.parse("2026-03-03T10:00:00Z");
    private static final Map<String, String> FLORENTINO = Map.of("id", UUID.randomUUID().toString(), "name",
            "Florentino");

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @MockitoBean
    WikiCatalog catalog;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;
    private CompetitionFixture competition;
    private String second;

    /** Two matches of the same teams, of which only the first was played. */
    @BeforeEach
    void schedule() throws Exception {
        var context = new ResolvedContext("VN", "vi-VN", UUID.randomUUID(), null, null, null, null, null, true, false);
        when(catalog.read(anyString(), anyString(), nullable(UUID.class), nullable(UUID.class), anyBoolean()))
                .thenReturn(new Catalog(List.of(new Reference(UUID.fromString(FLORENTINO.get("id")), "florentino",
                        "Florentino", null, null, null, null, null)), List.of(), List.of(), List.of(), List.of(),
                        context));

        api = new ApiCalls(mvc, json);
        competition = CompetitionFixture.draft(api);
        second = competition.series(SECOND_DAY);
        competition.newcomers("RED");
        competition.publish(List.of(competition.match("M1", competition.seriesId(), FIRST_DAY),
                competition.match("M2", second, SECOND_DAY)));
        competition.game().pick("BLUE", 0, FLORENTINO).wonBy("BLUE").publish();
        competition.game().pick("BLUE", 0, FLORENTINO).wonBy("BLUE").publish();
    }

    @Test
    void theTeamThatWonBeforeIsLikelierToWin() throws Exception {
        var matches = send("/forecasts").path("matches");

        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).path("key").asString()).isEqualTo("M2");
        assertThat(matches.get(0).path("teamAId").asString()).isEqualTo(competition.team("BLUE"));
        assertThat(matches.get(0).path("chance").asDouble()).isBetween(0.5, 1.0);
        assertThat(matches.get(0).path("fewGames").asBoolean()).isTrue();
        assertThat(matches.get(0).has("now")).isFalse();
    }

    @Test
    void anOpenMatchTellsItsScoresAndItsNextGame() throws Exception {
        var forecast = forecast();

        assertThat(forecast.path("before").path("scores")).hasSize(10);
        assertThat(forecast.path("games")).hasSize(1);
        assertThat(forecast.path("games").get(0).path("number").asInt()).isEqualTo(1);
        assertThat(forecast.path("games").get(0).has("id")).isFalse();
        assertThat(forecast.has("winnerId")).isFalse();
    }

    /** The side that won also has the players who played before: those of the other one are new. */
    @Test
    void aMatchTellsWhichFactorsSpeakForWhom() throws Exception {
        var factors = forecast().path("factors");

        assertThat(factors.valueStream().map(factor -> factor.path("factor").asString()))
                .containsExactly("RESULTS", "FORM", "EXPERIENCE");
        assertThat(factors.valueStream().map(factor -> factor.path("push").asDouble()))
                .allSatisfy(push -> assertThat(push).isPositive());
    }

    @Test
    void aMatchTellsHowOftenForecastsWereRightAtEachCertainty() throws Exception {
        var certainties = send("/matches/M2/forecast").path("certainties");

        assertThat(certainties.valueStream().map(level -> level.path("certainty").asString()))
                .containsExactly("EVEN", "SLIGHT", "CLEAR");
        assertThat(certainties.valueStream().map(level -> level.path("from").asDouble()))
                .containsExactly(0.5, 0.55, 0.7);
        assertThat(certainties.valueStream().map(level -> level.path("total").asInt())).containsOnly(0);
    }

    @Test
    void aDrawnBracketTellsHowLikelyEachTeamIsToWinTheCompetition() throws Exception {
        assertThat(send("/forecasts").path("titles")).isEmpty();

        competition.publish(List.of(competition.match("M1", competition.seriesId(), FIRST_DAY),
                competition.match("M2", second, SECOND_DAY), competition.rematch("M3", "M2", THIRD_DAY)));
        var titles = send("/forecasts").path("titles");

        assertThat(titles).hasSize(2);
        assertThat(titles.get(0).path("teamId").asString()).isEqualTo(competition.team("BLUE"));
        assertThat(titles.get(0).path("title").asDouble()).isBetween(0.5, 1.0);
        assertThat(titles.get(0).path("finalist").asDouble()).isEqualTo(1);
    }

    @Test
    void aFinishedDraftMovesTheChanceBeforeTheGameIsPlayed() throws Exception {
        String game = competition.game(second, 1).pick("RED", 0, FLORENTINO).publish();

        var forecast = forecast();
        var drafted = forecast.path("games").get(0);

        assertThat(drafted.path("id").asString()).isEqualTo(game);
        assertThat(drafted.path("drafted").asDouble()).isLessThan(drafted.path("chance").asDouble());
        assertThat(drafted.path("heroesB")).hasSize(1);
        assertThat(drafted.path("heroesB").get(0).path("heroId").asString()).isEqualTo(FLORENTINO.get("id"));
        assertThat(drafted.path("heroesB").get(0).path("push").asDouble()).isPositive();
        // One hero in one game may move the whole match by less than the answer tells.
        assertThat(forecast.path("now").path("chance").asDouble()).isPositive()
                .isLessThanOrEqualTo(forecast.path("before").path("chance").asDouble());
    }

    @Test
    void aWithdrawnGameNoLongerCounts() throws Exception {
        String lost = competition.game().wonBy("RED").publish();
        double after = forecast().path("before").path("chance").asDouble();

        competition.withdrawGame(lost);

        assertThat(forecast().path("before").path("chance").asDouble()).isGreaterThan(after);
    }

    @Test
    void aBrowserAsksForAMatchAgainAndGetsItOnlyWhenSomethingWasPublished() throws Exception {
        String path = path("/matches/M2/forecast");
        String tag = mvc.perform(get(path)).andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-cache, public")).andReturn().getResponse()
                .getHeader(HttpHeaders.ETAG);
        mvc.perform(get(path).header(HttpHeaders.IF_NONE_MATCH, tag)).andExpect(status().isNotModified());

        competition.game(second, 1).wonBy("RED").publish();

        mvc.perform(get(path).header(HttpHeaders.IF_NONE_MATCH, tag)).andExpect(status().isOk());
    }

    @Test
    void aMatchNothingIsKnownAboutHasNoForecast() throws Exception {
        assertThat(send("/matches/M1/forecast").has("forecast")).isFalse();
        assertThat(send("/matches/M1/forecast").path("record").path("total").asInt()).isZero();
    }

    @Test
    void aCompetitionReadersDoNotSeeHasNone() throws Exception {
        competition.withdraw();

        mvc.perform(get(path("/forecasts"))).andExpect(status().isNotFound());
    }

    private JsonNode forecast() throws Exception {
        return send("/matches/M2/forecast").path("forecast");
    }

    private JsonNode send(String part) throws Exception {
        return api.send(get(path(part)), null, 200);
    }

    private String path(String part) {
        return ROOT + "/competitions/" + competition.id() + part;
    }
}
