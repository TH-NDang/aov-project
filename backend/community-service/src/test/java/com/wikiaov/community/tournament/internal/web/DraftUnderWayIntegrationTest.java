package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.anyBoolean;
import static org.mockito.Mockito.anyString;
import static org.mockito.Mockito.nullable;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ResolvedContext;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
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

/** A match being played shows the draft of a game turn by turn; lists and statistics wait for its last pick. */
@CommunityApplicationTest
class DraftUnderWayIntegrationTest {
    private static final String[] EDITOR = {"tournament:read", "tournament:write", "tournament:publish"};
    /** The eight bans and seven of the ten picks: the fourth red hero and both fifth heroes are still open. */
    private static final int TURNS = 15;
    private static final List<String> OPEN = List.of("sides[1].participants[3].hero", "sides[0].participants[4].hero",
            "sides[1].participants[4].hero");

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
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
    void aMatchBeingPlayedPublishesAGameWhileItsDraftIsUnderWay() throws Exception {
        var competition = CompetitionFixture.published(api);
        String match = competition.series(Instant.now().minus(Duration.ofMinutes(20)));

        String id = competition.game(match, 1).draftedUntil(TURNS).publish();

        var game = read(ROOT + "/games/" + id);
        assertThat(game.path("drafting").asBoolean()).isTrue();
        assertThat(game.path("content").path("draft").path("turns")).hasSize(TURNS);
        assertThat(read(ROOT + "/games?seriesId=" + match).path("items")).hasSize(1);
    }

    @Test
    void listsAndStatisticsCountOnlyTheGamesWhoseDraftIsDone() throws Exception {
        var competition = CompetitionFixture.published(api);
        String match = competition.series(Instant.now().minus(Duration.ofMinutes(20)));
        String done = competition.game(match, 1).drafted().publish();
        competition.game(match, 2).draftedUntil(TURNS).publish();

        assertThat(read(ROOT + "/games/" + done).path("drafting").asBoolean()).isFalse();
        assertThat(read(ROOT + "/games?seriesId=" + match).path("items")).hasSize(2);
        assertThat(ids(read(ROOT + "/games?tournamentId=" + competition.id()))).containsExactly(done);
        var matches = read(ROOT + "/series?tournamentId=" + competition.id()).path("items");
        assertThat(matches).hasSize(1);
        assertThat(matches.get(0).path("gameCount").asInt()).isEqualTo(1);
        assertThat(ids(read(ROOT + "/competitions/" + competition.id() + "/lineups").path("games")))
                .containsExactly(done);
    }

    @Test
    void aMatchThatIsNotBeingPlayedWaitsForEveryHero() throws Exception {
        var competition = CompetitionFixture.published(api);
        for (var day : Arrays.asList(null, Instant.now().minus(Duration.ofDays(2)),
                Instant.now().plus(Duration.ofDays(1)))) {
            String id = competition.game(competition.series(day), 1).draftedUntil(TURNS).save();

            assertThat(strings(refused(id).path("missingFields"))).containsExactlyInAnyOrderElementsOf(OPEN);
        }
    }

    @Test
    void heroesWithoutDraftTurnsWaitEvenWhileTheMatchIsPlayed() throws Exception {
        var competition = CompetitionFixture.published(api);
        String match = competition.series(Instant.now().minus(Duration.ofMinutes(20)));
        String id = competition.game(match, 1).pick("RED", 4, Map.of()).save();

        assertThat(strings(refused(id).path("missingFields"))).containsExactly("sides[1].participants[4].hero");
    }

    private JsonNode refused(String gameId) throws Exception {
        return api.send(ApiCalls.as(post(ADMIN + "/games/" + gameId + "/publish"), "editor", EDITOR),
                Map.of("version", 0), 422);
    }

    private JsonNode read(String path) throws Exception {
        return api.send(get(path), null, 200);
    }

    private static List<String> ids(JsonNode page) {
        var games = page.has("items") ? page.path("items") : page;
        return games.valueStream().map(game -> game.path("id").asString()).toList();
    }

    private static List<String> strings(JsonNode values) {
        return values.valueStream().map(JsonNode::asString).toList();
    }
}
