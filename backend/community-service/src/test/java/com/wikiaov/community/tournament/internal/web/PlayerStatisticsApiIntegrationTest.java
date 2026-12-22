package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.anyBoolean;
import static org.mockito.Mockito.anyString;
import static org.mockito.Mockito.nullable;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ResolvedContext;
import com.wikiaov.community.tournament.internal.statistics.domain.LaneScore;
import com.wikiaov.community.tournament.internal.statistics.persistence.PublishedScores;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** What the published games a player sat in add up to, in every competition (spec 04). */
@CommunityApplicationTest
class PlayerStatisticsApiIntegrationTest {
    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    PublishedScores scores;
    @MockitoBean
    WikiCatalog catalog;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;

    @BeforeEach
    void calls() {
        api = new ApiCalls(mvc, json);
        var context = new ResolvedContext("VN", "vi-VN", UUID.randomUUID(), null, null, null, null, null, true, false);
        when(catalog.read(anyString(), anyString(), nullable(UUID.class), nullable(UUID.class), anyBoolean()))
                .thenReturn(new Catalog(List.of(), List.of(), List.of(), List.of(), List.of(), context));
    }

    @Test
    void thePublishedGamesOfAPlayerAddUpInAllByHeroAndByCompetition() throws Exception {
        var competition = CompetitionFixture.published(api);
        var airi = Map.of("name", "Airi");
        competition.game().pick("BLUE", 2, airi).wonBy("BLUE")
                .seen("BLUE", 2, Map.of("stats", Map.of("kills", 7, "deaths", 1, "assists", 4, "damageDealt", 43300)))
                .publish();
        competition.game().pick("BLUE", 2, airi).wonBy("RED").publish();
        competition.game().save();

        var statistics = statistics(competition.player("BLUE", 2));

        var total = statistics.path("total");
        assertThat(total.path("games").asInt()).isEqualTo(2);
        assertThat(total.path("wins").asInt()).isEqualTo(1);
        assertThat(total.path("scored").asInt()).isEqualTo(1);
        assertThat(total.path("kills").asInt()).isEqualTo(7);
        assertThat(total.path("dealtGames").asInt()).isEqualTo(1);
        assertThat(total.path("damageDealt").asLong()).isEqualTo(43300);
        assertThat(statistics.path("heroes").get(0).path("name").asString()).isEqualTo("Airi");
        assertThat(statistics.path("heroes").get(0).path("numbers").path("games").asInt()).isEqualTo(2);
        assertThat(statistics.path("competitions").get(0).path("id").asString()).isEqualTo(competition.id());
        assertThat(statistics.path("competitions").get(0).path("name").asString()).isEqualTo("Cup");
    }

    @Test
    void theGamesOfAWithdrawnCompetitionAreNotCounted() throws Exception {
        var competition = CompetitionFixture.published(api);
        competition.game().publish();
        assertThat(statistics(competition.player("RED", 0)).path("total").path("games").asInt()).isEqualTo(1);

        competition.withdraw();

        assertThat(statistics(competition.player("RED", 0)).path("total").path("games").asInt()).isZero();
    }

    @Test
    void aPlayerWithoutPublishedGamesHasNothingToAddUp() throws Exception {
        var statistics = statistics(UUID.randomUUID().toString());

        assertThat(statistics.path("total").path("games").asInt()).isZero();
        assertThat(statistics.path("heroes")).isEmpty();
        assertThat(statistics.path("competitions")).isEmpty();
    }

    @Test
    void theScoresOfEveryPlayerAddUpByLaneOverTheGamesThatKnowThem() throws Exception {
        var competition = CompetitionFixture.published(api);
        competition.game().seen("BLUE", 1, Map.of("stats", Map.of("kills", 7, "deaths", 1, "assists", 4))).publish();
        competition.game().seen("BLUE", 1, Map.of("stats", Map.of("kills", 2, "deaths", 3, "assists", 5))).publish();
        competition.game().seen("BLUE", 1, Map.of("stats", Map.of("kills", 9))).publish();
        competition.game().publish();
        competition.game().seen("BLUE", 1, Map.of("stats", Map.of("kills", 5, "deaths", 5, "assists", 5))).save();
        var jungler = UUID.fromString(competition.player("BLUE", 1));

        assertThat(scores.all()).filteredOn(score -> score.playerId().equals(jungler))
                .containsExactly(new LaneScore(jungler, Lane.JUNGLE, 2, 9, 4, 9));

        competition.withdraw();

        assertThat(scores.all()).noneMatch(score -> score.playerId().equals(jungler));
    }

    @Test
    void aPlayerReadInTooFewGamesIsSetAgainstNobody() throws Exception {
        var competition = CompetitionFixture.published(api);
        competition.game().seen("BLUE", 1, Map.of("stats", Map.of("kills", 7, "deaths", 1, "assists", 4))).publish();

        assertThat(statistics(competition.player("BLUE", 1)).has("peers")).isFalse();
    }

    private JsonNode statistics(String player) throws Exception {
        return json.readTree(mvc.perform(get(ROOT + "/players/" + player + "/statistics")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }
}
