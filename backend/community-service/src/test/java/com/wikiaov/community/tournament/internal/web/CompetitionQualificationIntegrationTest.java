package com.wikiaov.community.tournament.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.CompetitionType;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Team;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Tournament;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Berths, entrants' sources and the links between competitions they make, through the API. */
@CommunityApplicationTest
class CompetitionQualificationIntegrationTest {
    static final String ROOT = "/api/community/v1";
    static final String ADMIN = ROOT + "/admin";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @MockitoBean
    JwtDecoder decoder;

    @Test
    void anInternationalEventNamesWhereItsTeamsCameFromAndTheLeagueShowsWhereItsPlacesWent() throws Exception {
        var marker = marker();
        var circuit = send(post(ADMIN + "/pages"), Map.of("kind", "CIRCUIT", "code", marker + "-circuit", "content",
                Map.of("name", marker + " League", "shortName", "LG", "country", "VN", "sources",
                        List.of(Map.of("label", "Rules", "url", "https://example.com/league")))));
        send(post(ADMIN + "/pages/" + circuit.path("id").asText() + "/publish"), Map.of("version", 0));
        var first = team(marker, "first");
        var second = team(marker, "second");
        var league = tournament(marker, "league", LocalDate.of(2026, 8, 1));
        var event = tournament(marker, "event", LocalDate.of(2026, 12, 3));
        var leaguePlan = plan(List.of(Map.of("teamId", first), Map.of("teamId", second)), List.of());
        leaguePlan.put("circuitPageId", circuit.path("id").asText());
        publish(league, leaguePlan);
        var eventPlan = plan(
                List.of(Map.of("teamId", first, "status", "QUALIFIED", "source",
                        Map.of("tournamentId", league, "place", 1)),
                        Map.of("teamId", second, "status", "QUALIFIED", "source",
                                Map.of("tournamentId", league, "place", 2))),
                List.of(Map.of("tournamentId", league, "place", 1, "placeTo", 2, "stageCode", "MAIN")));
        var saved = send(put(ADMIN + "/competitions/" + event), Map.of("version", 0, "content", eventPlan));

        assertThat(read(get(ROOT + "/competitions/" + league)).path("qualification").path("onward").isEmpty())
                .as("a draft takes no team on for readers").isTrue();
        assertThat(read(get(ADMIN + "/competitions/" + league)).path("qualification").path("onward").get(0)
                .path("competition").path("published").asBoolean()).as("editors see the draft").isFalse();

        send(post(ADMIN + "/competitions/" + event + "/publish"), Map.of("version", saved.path("version").asLong()));
        var source = read(get(ROOT + "/competitions/" + event)).path("qualification").path("sources")
                .path(league.toString());
        assertThat(source.path("name").asText()).isEqualTo(marker + " league");
        assertThat(source.path("published").asBoolean()).isTrue();
        assertThat(source.path("circuit").path("region").asText()).isEqualTo(CompetitiveRegion.VN.name());

        var onward = read(get(ROOT + "/competitions/" + league)).path("qualification").path("onward");
        assertThat(onward).hasSize(1);
        assertThat(onward.get(0).path("competition").path("id").asText()).isEqualTo(event.toString());
        assertThat(onward.get(0).path("berths").get(0).path("placeTo").asInt()).isEqualTo(2);
        assertThat(onward.get(0).path("stages").path("MAIN").asText()).isEqualTo("Main stage");
        assertThat(onward.get(0).path("teams")).extracting(seat -> seat.path("teamId").asText())
                .containsExactly(first.toString(), second.toString());
    }

    @Test
    void aCompetitionCannotSendTeamsToItselfAndANamedSourceCannotBeDeleted() throws Exception {
        var marker = marker();
        var first = team(marker, "first");
        var second = team(marker, "second");
        var league = tournament(marker, "league", LocalDate.of(2026, 8, 1));
        var event = tournament(marker, "event", LocalDate.of(2026, 12, 3));
        var entrants = List.<Map<String, ?>>of(Map.of("teamId", first), Map.of("teamId", second));

        mvc.perform(authorized(put(ADMIN + "/competitions/" + event)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", 0, "content",
                        plan(entrants, List.of(Map.of("tournamentId", event, "place", 1)))))))
                .andExpect(status().isBadRequest());
        send(put(ADMIN + "/competitions/" + event), Map.of("version", 0, "content",
                plan(entrants, List.of(Map.of("tournamentId", league, "place", 1, "placeTo", 4)))));

        var impact = read(get(ADMIN + "/tournaments/" + league + "/deletion-impact"));
        assertThat(impact.path("canDelete").asBoolean()).isFalse();
    }

    @Test
    void aTeamKeepsTheRegionItPlaysIn() throws Exception {
        var marker = marker();
        var team = send(post(ADMIN + "/teams"), Map.of("content",
                new Team(marker + "-team", marker + " team", null, "HK", null, List.of(), null, CompetitiveRegion.TW)));

        assertThat(read(get(ADMIN + "/teams/" + team.path("id").asText())).path("content").path("region").asText())
                .isEqualTo("TW");
    }

    @Test
    void aMainEventListsWithItsPublishedPartsAndNothingElse() throws Exception {
        var marker = marker();
        var first = team(marker, "first");
        var second = team(marker, "second");
        var main = tournament(marker, "event", LocalDate.of(2026, 12, 3));
        var wildcard = part(marker, "wildcard", LocalDate.of(2026, 11, 16), main);
        var show = part(marker, "show", LocalDate.of(2026, 12, 20), main);
        var other = tournament(marker, "other", LocalDate.of(2026, 12, 3));
        var entrants = List.<Map<String, ?>>of(Map.of("teamId", first), Map.of("teamId", second));
        publish(main, plan(entrants, List.of()));
        publish(wildcard, plan(entrants, List.of()));
        publish(other, plan(entrants, List.of()));
        // A part still in draft stays out of the readers' list.
        send(put(ADMIN + "/competitions/" + show), Map.of("version", 0, "content", plan(entrants, List.of())));

        for (var detail : List.of("FULL", "LIST")) {
            var family = read(get(ROOT + "/competitions").param("mainEventId", main.toString())
                    .param("detail", detail).param("size", "50"));
            assertThat(family.path("items")).as(detail).extracting(item -> item.path("id").asText())
                    .containsExactlyInAnyOrder(main.toString(), wildcard.toString());
            assertThat(family.path("totalElements").asInt()).as(detail).isEqualTo(2);
        }
    }

    @Test
    void theCompetitionsOfATeamComeByWhenTheyStartWhateverWasPublishedLast() throws Exception {
        var marker = marker();
        var first = team(marker, "first");
        var second = team(marker, "second");
        var spring = tournament(marker, "spring", LocalDate.of(2025, 2, 22));
        var winter = tournament(marker, "winter", LocalDate.of(2026, 8, 29));
        var archive = tournament(marker, "archive", LocalDate.of(2020, 8, 22));
        var entrants = List.<Map<String, ?>>of(Map.of("teamId", first), Map.of("teamId", second));
        for (var tournament : List.of(winter, spring, archive)) {
            publish(tournament, plan(entrants, List.of()));
        }

        for (var detail : List.of("FULL", "LIST")) {
            var played = read(get(ROOT + "/competitions").param("teamId", first.toString()).param("detail", detail)
                    .param("size", "2"));
            assertThat(played.path("items")).as(detail).extracting(item -> item.path("id").asText())
                    .containsExactly(winter.toString(), spring.toString());
            assertThat(played.path("totalElements").asInt()).as(detail).isEqualTo(3);
        }
    }

    private static String marker() {
        return "qualify" + UUID.randomUUID().toString().substring(0, 8);
    }

    private static Map<String, Object> plan(List<Map<String, ?>> entrants, List<Map<String, ?>> berths) {
        var plan = new HashMap<String, Object>();
        plan.put("sourceUrl", "https://example.com/rules");
        plan.put("entrants", entrants);
        plan.put("stages", List.of(Map.of("code", "MAIN", "name", "Main stage", "format", "CUSTOM", "bestOf", 3,
                "legs", 1, "winPoints", 1, "lossPoints", 0, "advance", 0)));
        plan.put("berths", berths);
        return plan;
    }

    private void publish(UUID tournament, Map<String, Object> plan) throws Exception {
        var saved = send(put(ADMIN + "/competitions/" + tournament), Map.of("version", 0, "content", plan));
        send(post(ADMIN + "/competitions/" + tournament + "/publish"),
                Map.of("version", saved.path("version").asLong()));
    }

    private UUID tournament(String marker, String label, LocalDate startsOn) throws Exception {
        var content = new Tournament(marker + "-" + label, marker + " " + label, "VN", startsOn.getYear(), startsOn,
                startsOn.plusDays(20), null, null);
        return id(send(post(ADMIN + "/tournaments"), Map.of("content", content)));
    }

    private UUID part(String marker, String label, LocalDate startsOn, UUID mainEvent) throws Exception {
        var content = new Tournament(marker + "-" + label, marker + " event - " + label, "VN", startsOn.getYear(),
                startsOn, startsOn.plusDays(2), null, null, null, null, CompetitionType.QUALIFIER, null, null, null,
                null,
                null, null, null, mainEvent);
        return id(send(post(ADMIN + "/tournaments"), Map.of("content", content)));
    }

    private UUID team(String marker, String label) throws Exception {
        return id(send(post(ADMIN + "/teams"),
                Map.of("content", new Team(marker + "-" + label, marker + " " + label, null, null, null))));
    }

    private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
        return json.readTree(mvc.perform(authorized(request)).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString());
    }

    private JsonNode send(MockHttpServletRequestBuilder request, Object body) throws Exception {
        var response = mvc.perform(authorized(request).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body))).andExpect(status().isOk()).andReturn().getResponse();
        return json.readTree(response.getContentAsString());
    }

    private static MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder request) {
        return request.with(jwt().jwt(jwt -> jwt.subject("test-editor").issuer("https://issuer.example")).authorities(
                new SimpleGrantedAuthority("tournament:read"), new SimpleGrantedAuthority("tournament:write"),
                new SimpleGrantedAuthority("tournament:publish")));
    }

    private static UUID id(JsonNode view) {
        return UUID.fromString(view.path("id").asText());
    }
}
