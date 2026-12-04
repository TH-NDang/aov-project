package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.tournament.BroadcastChannels;
import com.wikiaov.community.tournament.BroadcastChannels.Broadcast;
import com.wikiaov.community.tournament.BroadcastChannels.Channel;
import com.wikiaov.community.tournament.BroadcastChannels.State;
import com.wikiaov.community.tournament.BroadcastChannels.Uploads;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** A running tournament takes its pairings, hours and videos from a broadcaster's uploads (ADR-049). */
@CommunityApplicationTest
class BroadcastFollowIntegrationTest {
    static final String[] EDITOR = {"tournament:read", "tournament:write", "tournament:publish"};
    static final String VN = "UCpnQwjzvDm1MOMtZV2zkVpA";
    static final String DAY_STREAM = "FUzu1kNldrA";
    static final String TITLE = "BLU vs RED | GRN vs YEL | VÒNG BẢNG | THỬ CUP 2026 (NGÀY 03/12)";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @MockitoBean
    JwtDecoder decoder;
    @MockitoBean
    BroadcastChannels channels;

    ApiCalls api;
    final Map<String, String> teams = new HashMap<>();
    final List<Broadcast> uploads = new ArrayList<>();
    String id;

    @BeforeEach
    void tournamentWithTwoOpenMatches() throws Exception {
        api = new ApiCalls(mvc, json);
        when(channels.available()).thenReturn(true);
        when(channels.channels(anyList())).thenReturn(List.of(new Channel(VN, "Liên Quân Mobile eSports-Garena")));
        when(channels.uploads(anyString(), any(), any()))
                .thenAnswer(call -> new Uploads(List.copyOf(uploads), true, null));

        for (var code : List.of("BLU", "RED", "GRN", "YEL")) {
            teams.put(code,
                    record("teams", Map.of("code", code("team"), "name", code + " Esports", "shortName", code)));
        }
        id = record("tournaments", Map.of("code", code("cup"), "name", "Thử Cup 2026", "region", "VN", "startsOn",
                "2026-12-03", "endsOn", "2026-12-06"));
        var stage = Map.of("code", "GROUP", "name", "Vòng bảng", "format", "CUSTOM", "bestOf", 3, "legs", 1,
                "winPoints", 1, "lossPoints", 0, "advance", 2);
        var tbd = Map.of("type", "TBD");
        var matches = List.of(
                Map.of("key", "g-m1", "stageCode", "GROUP", "round", 1, "label", "Lượt 1 · 3/12", "bestOf", 3, "a",
                        tbd, "b", tbd),
                Map.of("key", "g-m2", "stageCode", "GROUP", "round", 1, "label", "Lượt 1 · 3/12", "bestOf", 3, "a",
                        tbd, "b", tbd));
        var plan = Map.of("timezone", "Asia/Ho_Chi_Minh", "sourceUrl", "https://example.com/rules", "entrants",
                teams.values().stream().map(team -> Map.of("teamId", team)).toList(), "stages", List.of(stage),
                "matches", matches);
        var saved = api.send(editor(put(ADMIN + "/competitions/" + id)), Map.of("version", 0, "content", plan), 200);
        api.send(editor(post(ADMIN + "/competitions/" + id + "/publish")),
                Map.of("version", saved.path("version").asLong()), 200);
    }

    @Test
    void aDayStreamFillsThePublishedMatchesWithTeamsHoursAndTheSecondOfEachMatch() throws Exception {
        uploads.add(dayStream());

        var view = api.send(editor(post(ADMIN + "/competitions/" + id + "/broadcasts/run")), null, 200);

        assertThat(kinds(view)).startsWith("PUBLISHED").contains("FILLED", "TIMED", "OPENED", "VIDEO_ADDED");
        var published = api.send(get(ROOT + "/competitions/" + id), null, 200);
        var first = published.path("content").path("plan").path("matches").get(0);
        assertThat(first.path("a").path("teamId").asString()).isEqualTo(teams.get("BLU"));
        assertThat(first.path("b").path("teamId").asString()).isEqualTo(teams.get("RED"));
        assertThat(first.path("scheduledAt").asString()).isEqualTo("2026-12-03T06:00:00Z");
        var series = published.path("content").path("series").path(first.path("seriesId").asString());
        assertThat(series.path("sourceUrl").asString())
                .isEqualTo("https://www.youtube.com/watch?v=FUzu1kNldrA&t=1916s");
        var second = published.path("content").path("plan").path("matches").get(1);
        assertThat(second.path("a").path("teamId").asString()).isEqualTo(teams.get("GRN"));
        assertThat(second.path("scheduledAt").asString()).isEqualTo("2026-12-03T08:00:00Z");
    }

    @Test
    void theVideoOfTheMatchTakesThePlaceOfTheDayStreamWhichStaysAmongTheOtherVideos() throws Exception {
        uploads.add(dayStream());
        api.send(editor(post(ADMIN + "/competitions/" + id + "/broadcasts/run")), null, 200);
        uploads.add(new Broadcast("SCVSZ9Pwe4w", VN, "Liên Quân Mobile eSports-Garena",
                "BLU ESPORTS vs RED ESPORTS - VÒNG BẢNG | THỬ CUP 2026 (NGÀY 03/12)", "",
                Instant.parse("2026-12-04T02:00:00Z"), null, 1800, false, State.DONE));

        var view = api.send(editor(post(ADMIN + "/competitions/" + id + "/broadcasts/run")), null, 200);

        assertThat(kinds(view)).contains("VIDEO_UPGRADED");
        var published = api.send(get(ROOT + "/competitions/" + id), null, 200);
        var first = published.path("content").path("plan").path("matches").get(0);
        var series = published.path("content").path("series").path(first.path("seriesId").asString());
        assertThat(series.path("sourceUrl").asString()).isEqualTo("https://www.youtube.com/watch?v=SCVSZ9Pwe4w");
        assertThat(series.path("otherVideos").get(0).path("url").asString())
                .isEqualTo("https://www.youtube.com/watch?v=FUzu1kNldrA&t=1916s");
    }

    @Test
    void aDraftWithAnEditorsUnpublishedChangeKeepsTheFindingsInTheDraft() throws Exception {
        var draft = api.send(editor(get(ADMIN + "/competitions/" + id)), null, 200);
        var plan = json.convertValue(draft.path("content").path("plan"), Map.class);
        plan.put("notes", "An editor's note");
        api.send(editor(put(ADMIN + "/competitions/" + id)),
                Map.of("version", draft.path("version").asLong(), "content", plan), 200);
        uploads.add(dayStream());

        var view = api.send(editor(post(ADMIN + "/competitions/" + id + "/broadcasts/run")), null, 200);

        assertThat(kinds(view)).startsWith("HELD").doesNotContain("PUBLISHED");
        var published = api.send(get(ROOT + "/competitions/" + id), null, 200);
        assertThat(published.path("content").path("plan").path("matches").get(0).path("a").path("type").asString())
                .isEqualTo("TBD");
        var edited = api.send(editor(get(ADMIN + "/competitions/" + id)), null, 200);
        assertThat(edited.path("content").path("plan").path("matches").get(0).path("a").path("teamId").asString())
                .isEqualTo(teams.get("BLU"));
    }

    @Test
    void aNameNoTeamAnswersToIsListedAsPending() throws Exception {
        uploads.add(new Broadcast("abcdefghijk", VN, "VN", "BLU vs XYZ | VÒNG BẢNG | THỬ CUP 2026 (NGÀY 03/12)", "",
                Instant.parse("2026-12-03T10:00:00Z"), null, 1800, false, State.DONE));

        var view = api.send(editor(post(ADMIN + "/competitions/" + id + "/broadcasts/run")), null, 200);

        var pending = view.path("report").path("pending");
        assertThat(pending.findValuesAsString("reason")).contains("UNKNOWN_TEAM");
        assertThat(pending.findValuesAsString("name")).contains("XYZ");
    }

    @Test
    void theSwitchAndTheWordsThatNameTheTournamentAreKept() throws Exception {
        var view = api.send(editor(put(ADMIN + "/competitions/" + id + "/broadcasts")),
                Map.of("enabled", false, "tags", List.of("TC 2026")), 200);

        assertThat(view.path("enabled").asBoolean()).isFalse();
        assertThat(view.path("tags").get(0).asString()).isEqualTo("TC 2026");
        assertThat(view.path("defaultTags").get(0).asString()).isEqualTo("Thử Cup 2026");
        assertThat(view.path("running").asBoolean()).isFalse();
        api.send(editor(put(ADMIN + "/competitions/" + id + "/broadcasts")),
                Map.of("enabled", true, "tags", List.of("x")), 400);
    }

    static Broadcast dayStream() {
        return new Broadcast(DAY_STREAM, VN, "Liên Quân Mobile eSports-Garena", TITLE,
                "Lịch thi đấu:\n⚡ 13:00 ▶ BLU vs RED\n⚡ 15:00 ▶ GRN vs YEL",
                Instant.parse("2026-12-03T05:00:00Z"), Instant.parse("2026-12-03T05:28:04Z"), 30000, true,
                State.DONE);
    }

    List<String> kinds(JsonNode view) {
        var kinds = new ArrayList<String>();
        view.path("report").path("events").forEach(event -> kinds.add(event.path("kind").asString()));
        return kinds;
    }

    String record(String kind, Map<String, Object> content) throws Exception {
        return api.send(editor(post(ADMIN + "/" + kind)), Map.of("content", content), 200).path("id").asString();
    }

    static MockHttpServletRequestBuilder editor(MockHttpServletRequestBuilder request) {
        return as(request, "editor", EDITOR);
    }

    static String code(String prefix) {
        return prefix + "-" + UUID.randomUUID();
    }
}
