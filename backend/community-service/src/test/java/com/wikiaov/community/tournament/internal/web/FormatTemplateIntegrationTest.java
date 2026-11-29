package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Shared formats that tournaments copy their stage rules from (spec 04, shared formats; ADR-041). */
@CommunityApplicationTest
class FormatTemplateIntegrationTest {
    private static final String FORMATS = ADMIN + "/format-templates";
    private static final String[] EDITOR = {"tournament:read", "tournament:write"};

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;

    @BeforeEach
    void calls() {
        api = new ApiCalls(mvc, json);
    }

    @Test
    void aFormatKeepsTheRulesOfItsStagesAndWhoLastChangedIt() throws Exception {
        String name = name("Vòng tròn 2 lượt rồi playoffs");

        var format = create(name, "Chín đội", List.of(league(5, 2), playoffs(7)), 200);

        assertThat(format.path("name").asString()).isEqualTo(name);
        assertThat(format.path("note").asString()).isEqualTo("Chín đội");
        assertThat(format.path("version").asLong()).isZero();
        assertThat(format.path("editedByName").asString()).isEqualTo("editor");
        var group = format.path("stages").get(0);
        assertThat(group.path("format").asString()).isEqualTo("ROUND_ROBIN");
        assertThat(group.path("bestOf").asInt()).isEqualTo(5);
        assertThat(group.path("legs").asInt()).isEqualTo(2);
        assertThat(group.path("advance").asInt()).isEqualTo(6);
        assertThat(group.path("tieBreakers").toString()).isEqualTo("[\"GAME_DIFF\",\"GAME_WINS\"]");
        assertThat(group.has("teamIds")).as("a format holds no teams").isFalse();
        assertThat(group.has("patches")).as("a format holds no game updates").isFalse();
        assertThat(format.path("stages").get(1).path("draftRule").asString()).isEqualTo("GLOBAL");
        assertThat(format.path("uses").isEmpty()).isTrue();
        assertThat(listed(format.path("id").asString())).isNotNull();
    }

    @Test
    void aFormatChangesOnlyAtTheVersionItWasRead() throws Exception {
        var format = create(name("Loại trực tiếp"), null, List.of(playoffs(5)), 200);
        String id = format.path("id").asString();

        var changed = update(id, 0, format.path("name").asString(), List.of(playoffs(7)), 200);

        assertThat(changed.path("version").asLong()).isEqualTo(1);
        assertThat(changed.path("stages").get(0).path("bestOf").asInt()).isEqualTo(7);
        update(id, 0, format.path("name").asString(), List.of(playoffs(3)), 409);
        update(UUID.randomUUID().toString(), 0, name("Không có"), List.of(playoffs(3)), 404);
    }

    @Test
    void aTournamentThatCopiedAFormatIsAUseThatSaysWhetherItStillMatches() throws Exception {
        var format = create(name("AOG"), null, List.of(league(5, 2), playoffs(7)), 200);
        String id = format.path("id").asString();
        var competition = CompetitionFixture.draft(api);
        save(competition, List.of(league(5, 2), playoffs(7)), Map.of("id", id, "version", 0, "name", "AOG"));

        var use = listed(id).path("uses").get(0);

        assertThat(use.path("tournamentId").asString()).isEqualTo(competition.id());
        assertThat(use.path("templateVersion").asLong()).isZero();
        assertThat(use.path("same").asBoolean()).isTrue();

        update(id, 0, format.path("name").asString(), List.of(league(3, 2), playoffs(7)), 200);
        var after = listed(id).path("uses").get(0);
        assertThat(after.path("templateVersion").asLong()).as("the tournament keeps the version it copied").isZero();
        assertThat(after.path("same").asBoolean()).as("its rules are its own").isFalse();
        var plan = api.send(as(get(ADMIN + "/competitions/" + competition.id()), "editor", EDITOR), null, 200);
        assertThat(plan.path("content").path("plan").path("stages").get(0).path("bestOf").asInt()).isEqualTo(5);
    }

    @Test
    void removingAFormatLeavesTheTournamentsThatCopiedIt() throws Exception {
        var format = create(name("Hai bảng"), null, List.of(league(3, 1)), 200);
        String id = format.path("id").asString();
        var competition = CompetitionFixture.draft(api);
        save(competition, List.of(league(3, 1)), Map.of("id", id, "version", 0, "name", "Hai bảng"));

        api.send(as(post(FORMATS + "/" + id + "/remove"), "editor", EDITOR), null, 204);

        assertThat(listed(id)).isNull();
        var plan = api.send(as(get(ADMIN + "/competitions/" + competition.id()), "editor", EDITOR), null, 200)
                .path("content").path("plan");
        assertThat(plan.path("formatTemplate").path("name").asString()).isEqualTo("Hai bảng");
        assertThat(plan.path("stages").get(0).path("legs").asInt()).isEqualTo(1);
        api.send(as(post(FORMATS + "/" + id + "/remove"), "editor", EDITOR), null, 404);
    }

    @Test
    void aFormatWithoutANameStagesOrValidRulesIsRefused() throws Exception {
        String taken = name("Trùng tên");
        create(taken, null, List.of(playoffs(5)), 200);

        create(" ", null, List.of(playoffs(5)), 400);
        create("x".repeat(201), null, List.of(playoffs(5)), 400);
        create(name("Ghi chú dài"), "x".repeat(2001), List.of(playoffs(5)), 400);
        create(name("Không giai đoạn"), null, List.of(), 400);
        create(name("BO6"), null, List.of(playoffs(6)), 400);
        create(name("Năm lượt"), null, List.of(league(3, 5)), 400);
        create(name("Trùng mã"), null, List.of(playoffs(5), playoffs(7)), 400);
        create(taken.toUpperCase(), null, List.of(playoffs(5)), 409);
    }

    @Test
    void aPlanNamesTheFormatItRemembersInFull() throws Exception {
        var competition = CompetitionFixture.draft(api);

        api.send(as(put(ADMIN + "/competitions/" + competition.id()), "editor", EDITOR),
                Map.of("version", 0, "content", plan(competition, List.of(playoffs(5)),
                        Map.of("id", UUID.randomUUID().toString(), "version", 0, "name", " "))),
                400);
    }

    @Test
    void readersListFormatsAndOnlyEditorsChangeThem() throws Exception {
        api.send(as(get(FORMATS), "reader", "tournament:read"), null, 200);
        api.send(as(post(FORMATS), "reader", "tournament:read"), body(name("Chỉ đọc"), null, List.of(playoffs(5))),
                403);
        api.send(as(get(FORMATS), "stranger"), null, 403);
    }

    private JsonNode create(String name, @Nullable String note, List<Map<String, Object>> stages, int status)
            throws Exception {
        return api.send(as(post(FORMATS), "editor", EDITOR), body(name, note, stages), status);
    }

    private JsonNode update(String id, long version, String name, List<Map<String, Object>> stages, int status)
            throws Exception {
        var body = body(name, null, stages);
        body.put("version", version);
        return api.send(as(put(FORMATS + "/" + id), "editor", EDITOR), body, status);
    }

    private @Nullable JsonNode listed(String id) throws Exception {
        for (var format : api.send(as(get(FORMATS), "editor", EDITOR), null, 200)) {
            if (format.path("id").asString().equals(id)) {
                return format;
            }
        }
        return null;
    }

    private void save(CompetitionFixture competition, List<Map<String, Object>> stages, Map<String, Object> template)
            throws Exception {
        api.send(as(put(ADMIN + "/competitions/" + competition.id()), "editor", EDITOR),
                Map.of("version", 0, "content", plan(competition, stages, template)), 200);
    }

    private static Map<String, Object> plan(CompetitionFixture competition, List<Map<String, Object>> stages,
            Map<String, Object> template) {
        return Map.of("sourceUrl", "https://example.com/rules",
                "entrants", List.of(Map.of("teamId", competition.team("BLUE")),
                        Map.of("teamId", competition.team("RED"))),
                "stages", stages, "formatTemplate", template);
    }

    private static Map<String, Object> body(String name, @Nullable String note, List<Map<String, Object>> stages) {
        var body = new HashMap<String, Object>(Map.of("name", name, "stages", stages));
        if (note != null) {
            body.put("note", note);
        }
        return body;
    }

    private static Map<String, Object> league(int bestOf, int legs) {
        return Map.of("code", "GROUP", "name", "Vòng bảng", "format", "ROUND_ROBIN", "bestOf", bestOf, "legs", legs,
                "winPoints", 1, "lossPoints", 0, "advance", 6, "tieBreakers", List.of("GAME_DIFF", "GAME_WINS"));
    }

    private static Map<String, Object> playoffs(int bestOf) {
        return Map.of("code", "PLAYOFF", "name", "Playoffs", "format", "DOUBLE_ELIMINATION", "bestOf", bestOf,
                "legs", 1, "winPoints", 0, "lossPoints", 0, "advance", 1, "tieBreakers", List.of(),
                "draftRule", "GLOBAL");
    }

    private static String name(String base) {
        return base + " " + UUID.randomUUID();
    }
}
