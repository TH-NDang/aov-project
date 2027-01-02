package com.wikiaov.build.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.SeaweedFsTestConfiguration;
import com.wikiaov.TestcontainersConfiguration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.json.JsonMapper;

/** ADR-103: builds made by the machine wait for an editor, then show until real builds of their version exist. */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, SeaweedFsTestConfiguration.class})
@ActiveProfiles("test")
@DockerBacked
@SuppressWarnings("unchecked")
class MachineBuildIntegrationTest {
    private static final String ADMIN = "/api/wiki/v1/admin/machine-build-runs";
    private static final String PUBLIC = "/api/wiki/v1/machine-builds";
    private static final String IN_PLAY = "2026-s4", ON_TEST = "2027-s1";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;

    private UUID ruleset, inPlay, onTest;
    private final Map<String, UUID> ids = new HashMap<>();

    @BeforeEach
    void seed() {
        jdbc.sql("TRUNCATE patch.game_patch, patch.gameplay_ruleset, patch.ranked_season CASCADE").update();
        jdbc.sql("TRUNCATE build.capture, build.arcana_page, build.enchantment_set CASCADE").update();
        jdbc.sql("TRUNCATE item.item, hero.import_job, hero.hero CASCADE").update();
        ids.clear();

        ruleset = UUID.randomUUID();
        jdbc.sql("INSERT INTO patch.gameplay_ruleset VALUES (?, 'aov-standard', 'Fixture', 'ACTIVE', now())")
                .param(ruleset).update();
        jdbc.sql("INSERT INTO patch.region_ruleset_assignment (id, region_id, ruleset_id, valid_from) "
                + "SELECT ?, id, ?, '2020-01-01' FROM patch.region WHERE code = 'VN'")
                .params(UUID.randomUUID(), ruleset).update();
        inPlay = version(IN_PLAY, 1);
        jdbc.sql("INSERT INTO patch.patch_release (id, patch_variant_id, region_id, effective_at, created_at) "
                + "SELECT ?, ?, id, '2026-01-01', now() FROM patch.region WHERE code = 'VN'")
                .params(UUID.randomUUID(), inPlay).update();
        onTest = version(ON_TEST, 2);
        jdbc.sql("UPDATE patch.patch_variant SET test_opened_on = '2026-12-03' WHERE id = ?").param(onTest).update();

        for (String code : List.of("toro", "krixi", "erin")) {
            hero(code);
        }
        for (int number = 1; number <= 8; number++) {
            item("item-" + number);
        }
    }

    /** Leaves no release behind: the database is shared, and other tests start from a market without one. */
    @AfterEach
    void clearVersions() {
        jdbc.sql("TRUNCATE patch.game_patch, patch.gameplay_ruleset, patch.ranked_season CASCADE").update();
    }

    @Test
    void importsARunWithItsReasonsAllWaiting() throws Exception {
        var detail = send(post(ADMIN), run("s1-first", ON_TEST), 201, writer());

        assertThat(run(detail)).containsEntry("code", "s1-first").containsEntry("patchCode", ON_TEST)
                .containsEntry("waiting", 3).containsEntry("approved", 0).containsEntry("rejected", 0);
        assertThat(builds(detail)).hasSize(3).allSatisfy(build -> assertThat(build).containsEntry("status", "WAITING")
                .containsEntry("note", null).containsEntry("items", items(1, 2, 3, 4, 5, 6)));
        var made = (Map<String, Object>) build(detail, "erin", "MAGICAL").get("made");
        assertThat(made).containsEntry("kit", Map.of("basicShare", 40, "ranged", true, "healthScales", false));
        assertThat((List<Map<String, Object>>) detail.get("items")).first().satisfies(note -> assertThat(note)
                .containsEntry("itemId", id("item-1")).containsEntry("fresh", true).containsEntry("part", null)
                .containsEntry("suits", "BASIC_ATTACKS").containsEntry("use", Map.of("vi-VN", "Does item-1")));
        assertThat(made).containsEntry("like", List.of(id("krixi"))).containsEntry("previous",
                items(1, 2, 3, 4, 5, 8));
        var pick = ((List<Map<String, Object>>) made.get("picks")).getFirst();
        assertThat(pick).containsEntry("itemId", id("item-1")).containsEntry("sources", List.of("max-health"))
                .containsEntry("rankBefore", null).containsEntry("rankAfter", 4);
        assertThat((List<Map<String, Object>>) pick.get("next")).singleElement()
                .satisfies(next -> assertThat(next).containsEntry("itemId", id("item-7")).containsEntry("damage", -3));
        assertThat((List<Map<String, Object>>) made.get("swaps")).singleElement()
                .satisfies(swap -> assertThat(swap).containsEntry("against", "TRUE_DAMAGE").containsEntry("in",
                        id("item-8")));

        assertThat(code(send(post(ADMIN), run("s1-first", ON_TEST), 409, writer()))).isEqualTo("MACHINE_RUN_EXISTS");
        var page = send(get(ADMIN), null, 200, writer());
        assertThat((List<Map<String, Object>>) page.get("items")).singleElement()
                .satisfies(row -> assertThat(row).containsEntry("waiting", 3));
    }

    @Test
    void rejectsARunThatNamesWhatIsNotThereOrPlaysAHeroOneWayTwice() throws Exception {
        assertThat(code(send(post(ADMIN), run("bad-patch", "2031-s1"), 422, writer()))).isEqualTo("BUILD_INVALID");

        var unknown = run("bad-item", ON_TEST);
        pick(unknown, 0, 2).put("item", "item-nowhere");
        var problem = send(post(ADMIN), unknown, 422, writer());
        assertThat(problem.toString()).contains("item-nowhere");

        var twice = run("twice", ON_TEST);
        pick(twice, 0, 2).put("item", "item-1");
        assertThat(code(send(post(ADMIN), twice, 422, writer()))).isEqualTo("BUILD_INVALID");

        var describedTwice = run("described-twice", ON_TEST);
        ((List<Map<String, Object>>) describedTwice.get("items")).set(1, note("item-1", false));
        assertThat(code(send(post(ADMIN), describedTwice, 422, writer()))).isEqualTo("BUILD_INVALID");

        var sameWay = run("same-way", ON_TEST);
        ((List<Map<String, Object>>) sameWay.get("builds")).get(1).put("damageKind", "MAGICAL");
        assertThat(code(send(post(ADMIN), sameWay, 422, writer()))).isEqualTo("BUILD_INVALID");
        assertThat(jdbc.sql("SELECT count(*) FROM build.machine_run").query(Long.class).single()).isZero();
    }

    @Test
    void onlyAnApprovedBuildIsPublicAndOnlyAtItsVersion() throws Exception {
        var detail = send(post(ADMIN), run("s1-first", ON_TEST), 201, writer());
        var physical = build(detail, "erin", "PHYSICAL");
        String path = builds(detail, physical);
        assertThat(publicBuilds("erin", onTest)).isEmpty();

        send(put(path), review(physical, "APPROVED", items(1, 2, 3, 4, 5, 7)), 403, writer());
        send(put(path), review(physical, "APPROVED", List.of(id("item-1"))), 400, publisher());
        var unknown = Stream.concat(items(1, 2, 3, 4, 5).stream(), Stream.of(UUID.randomUUID().toString())).toList();
        assertThat(code(send(put(path), review(physical, "APPROVED", unknown), 422, publisher())))
                .isEqualTo("BUILD_INVALID");
        var reviewed = send(put(path), review(physical, "APPROVED", items(1, 2, 3, 4, 5, 7)), 200, publisher());
        assertThat(run(reviewed)).containsEntry("waiting", 2).containsEntry("approved", 1);
        assertThat(builds(reviewed)).singleElement().satisfies(build -> assertThat(build)
                .containsEntry("items", items(1, 2, 3, 4, 5, 7)).containsEntry("made", physical.get("made")));
        assertThat(code(send(put(path), review(physical, "REJECTED", items(1, 2, 3, 4, 5, 6)), 409, publisher())))
                .isEqualTo("BUILD_VERSION_CONFLICT");

        assertThat(publicBuilds("erin", onTest)).singleElement().satisfies(build -> assertThat(build)
                .containsEntry("damageKind", "PHYSICAL").containsEntry("items", items(1, 2, 3, 4, 5, 7))
                .doesNotContainKeys("note", "status"));
        assertThat(publicBuilds("erin", null)).isEmpty();
        assertThat(publicBuilds("erin", inPlay)).isEmpty();
        assertThat(publicBuilds("krixi", onTest)).isEmpty();
        send(get(PUBLIC).param("hero", "erin").param("region", "VN").param("other", "1"), null, 400, writer());
        send(get(PUBLIC).param("hero", "nobody").param("region", "VN"), null, 404, writer());
    }

    @Test
    void severalBuildsAreApprovedAllOrNone() throws Exception {
        var detail = send(post(ADMIN), run("s1-first", ON_TEST), 201, writer());
        var all = builds(detail).stream()
                .map(build -> Map.of("buildId", build.get("id"), "expectedVersion", build.get("version"))).toList();
        String path = ADMIN + "/" + run(detail).get("id") + "/approvals";

        var stale = new ArrayList<>(all);
        stale.set(2, Map.of("buildId", builds(detail).get(2).get("id"), "expectedVersion", 9));
        assertThat(code(send(post(path), Map.of("builds", stale), 409, publisher())))
                .isEqualTo("BUILD_VERSION_CONFLICT");
        assertThat(publicBuilds("erin", onTest)).isEmpty();

        var approved = send(post(path), Map.of("builds", all), 200, publisher());
        assertThat(run(approved)).containsEntry("waiting", 0).containsEntry("approved", 3);
        assertThat(publicBuilds("erin", onTest)).extracting(build -> build.get("damageKind"))
                .containsExactly("MAGICAL", "PHYSICAL");
    }

    @Test
    void realBuildsOfTheVersionTakeThePlaceOfTheMachineOnes() throws Exception {
        approveAll(send(post(ADMIN), run("s1-first", ON_TEST), 201, writer()));
        approveAll(send(post(ADMIN), run("s4-late", IN_PLAY), 201, writer()));
        assertThat(publicBuilds("erin", null)).hasSize(2);

        capture("erin", inPlay);
        assertThat(publicBuilds("erin", null)).isEmpty();
        assertThat(publicBuilds("krixi", null)).hasSize(1);
        assertThat(publicBuilds("erin", onTest)).hasSize(2);

        capture("erin", onTest);
        assertThat(publicBuilds("erin", onTest)).isEmpty();
    }

    @Test
    void aRunReviewedSinceItWasReadIsNotDeleted() throws Exception {
        var detail = send(post(ADMIN), run("s1-first", ON_TEST), 201, writer());
        String path = ADMIN + "/" + run(detail).get("id");
        approveAll(detail);

        assertThat(code(send(delete(path).param("expectedVersion", run(detail).get("version").toString()), null, 409,
                writer()))).isEqualTo("BUILD_VERSION_CONFLICT");
        var now = send(get(path), null, 200, writer());
        send(delete(path).param("expectedVersion", run(now).get("version").toString()), null, 204, writer());
        assertThat(publicBuilds("erin", onTest)).isEmpty();
        assertThat(code(send(get(path), null, 404, writer()))).isEqualTo("MACHINE_RUN_NOT_FOUND");
    }

    private void approveAll(Map<String, Object> detail) throws Exception {
        send(post(ADMIN + "/" + run(detail).get("id") + "/approvals"), Map.of("builds", builds(detail).stream()
                .map(build -> Map.of("buildId", build.get("id"), "expectedVersion", build.get("version"))).toList()),
                200, publisher());
    }

    private List<Map<String, Object>> publicBuilds(String hero, UUID patchVariantId) throws Exception {
        var request = get(PUBLIC).param("hero", hero).param("region", "VN");
        if (patchVariantId != null) {
            request.param("patchVariantId", patchVariantId.toString());
        }
        var response = mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse();
        return (List<Map<String, Object>>) json.readValue(response.getContentAsString(), Map.class).get("builds");
    }

    /** Erin is played with either damage, magic the more often; Krixi one way. */
    private static Map<String, Object> run(String code, String patchCode) {
        var run = new HashMap<String, Object>();
        run.put("code", code);
        run.put("patchCode", patchCode);
        run.put("method", "habit-and-numbers-1");
        run.put("madeAt", "2027-01-02T03:00:00Z");
        run.put("items", new ArrayList<>(List.of(note("item-1", true), note("item-7", false))));
        run.put("builds", new ArrayList<>(List.of(made("erin", "MAGICAL", 9), made("erin", "PHYSICAL", 2),
                made("krixi", "MAGICAL", 11))));
        return run;
    }

    private static Map<String, Object> note(String item, boolean fresh) {
        return Map.of("item", item, "fresh", fresh, "suits", "BASIC_ATTACKS", "use", Map.of("vi-VN", "Does " + item));
    }

    private static Map<String, Object> made(String hero, String damageKind, int ownBuilds) {
        List<Map<String, Object>> picks = new ArrayList<>();
        for (int number = 1; number <= 6; number++) {
            var pick = new HashMap<String, Object>();
            pick.put("item", "item-" + number);
            pick.put("fresh", number == 1);
            pick.put("ownCount", 3);
            pick.put("ownTotal", 9);
            pick.put("like", List.of(Map.of("hero", "krixi", "count", 4, "total", 11)));
            pick.put("damage", 12);
            pick.put("toughness", 4);
            pick.put("sources", List.of("max-health"));
            pick.put("next", List.of(Map.of("item", "item-7", "damage", -3, "toughness", 1)));
            pick.put("rankAfter", number == 1 ? 4 : null);
            picks.add(pick);
        }
        var build = new HashMap<String, Object>();
        build.put("hero", hero);
        build.put("damageKind", damageKind);
        build.put("place", "LANE");
        build.put("kit", Map.of("basicShare", 40, "ranged", true, "healthScales", false));
        build.put("ownBuilds", ownBuilds);
        build.put("like", List.of("krixi"));
        build.put("previous", List.of("item-1", "item-2", "item-3", "item-4", "item-5", "item-8"));
        build.put("picks", picks);
        build.put("tries", List.of(Map.of("item", "item-7", "replaces", "item-3", "rankBefore", 20, "rankAfter", 3,
                "damage", 5, "toughness", 0)));
        build.put("swaps", List.of(Map.of("against", "TRUE_DAMAGE", "out", "item-6", "in", "item-8", "damage", 1,
                "toughness", 9)));
        return build;
    }

    private static Map<String, Object> pick(Map<String, Object> run, int build, int pick) {
        var builds = (List<Map<String, Object>>) run.get("builds");
        return ((List<Map<String, Object>>) builds.get(build).get("picks")).get(pick);
    }

    private static Map<String, Object> review(Map<String, Object> build, String status, List<String> items) {
        return Map.of("expectedVersion", build.get("version"), "status", status, "items", items);
    }

    private static Map<String, Object> run(Map<String, Object> answer) {
        return (Map<String, Object>) answer.get("run");
    }

    private static List<Map<String, Object>> builds(Map<String, Object> answer) {
        return (List<Map<String, Object>>) answer.get("builds");
    }

    private static Map<String, Object> build(Map<String, Object> answer, String hero, String damageKind) {
        return builds(answer).stream()
                .filter(build -> hero.equals(build.get("heroCode")) && damageKind.equals(build.get("damageKind")))
                .findFirst().orElseThrow();
    }

    private static String builds(Map<String, Object> detail, Map<String, Object> build) {
        return ADMIN + "/" + run(detail).get("id") + "/builds/" + build.get("id");
    }

    private String id(String code) {
        return ids.get(code).toString();
    }

    private List<String> items(int... numbers) {
        return IntStream.of(numbers).mapToObj(number -> id("item-" + number)).toList();
    }

    private UUID version(String code, int ordinal) {
        UUID patch = UUID.randomUUID(), variant = UUID.randomUUID();
        jdbc.sql("INSERT INTO patch.game_patch (id, code, status, created_at, created_by_issuer, created_by_subject) "
                + "VALUES (?, ?, 'PUBLISHED', now(), 'test', 'editor')").params(patch, code).update();
        jdbc.sql("INSERT INTO patch.patch_variant (id, patch_id, ruleset_id, variant_code, ruleset_ordinal, status, "
                + "published_at, created_at) VALUES (?, ?, ?, 'standard', ?, 'PUBLISHED', now(), now())")
                .params(variant, patch, ruleset, ordinal).update();
        return variant;
    }

    private void hero(String code) {
        ids.put(code, UUID.randomUUID());
        jdbc.sql("INSERT INTO hero.hero (id, code, created_at, created_by_issuer, created_by_subject) "
                + "VALUES (?, ?, now(), 'test', 'editor')").params(ids.get(code), code).update();
    }

    private void item(String code) {
        UUID owner = UUID.randomUUID(), revision = UUID.randomUUID();
        ids.put(code, owner);
        jdbc.sql("INSERT INTO item.item VALUES (?, ?, now(), 'test', 'editor')").params(owner, code).update();
        jdbc.sql("INSERT INTO item.item_revision (id, owner_id, ruleset_id, revision_no, state, version, cause, "
                + "effective_from_patch_variant_id, gameplay, created_at, updated_at, created_by_issuer, "
                + "created_by_subject, updated_by_issuer, updated_by_subject) VALUES (?, ?, ?, 1, 'DRAFT', 1, "
                + "'DATA_BASELINE', ?, '{}', now(), now(), 'test', 'editor', 'test', 'editor')")
                .params(revision, owner, ruleset, inPlay).update();
        jdbc.sql("UPDATE item.item_revision SET state = 'PUBLISHED', publication_sequence = 1, published_at = now() "
                + "WHERE id = ?").param(revision).update();
    }

    /** A confirmed capture of the market with one build of the hero, read while {@code version} was in force. */
    private void capture(String hero, UUID version) {
        UUID capture = UUID.randomUUID(), set = UUID.randomUUID();
        String key = (capture.toString() + capture).replace("-", "");
        jdbc.sql("INSERT INTO build.capture (id, code, region_code, source_kind, source_label, captured_at, "
                + "source_time_zone, source_run, patch_variant_id, confirmed_at, confirmed_by_issuer, "
                + "confirmed_by_subject, version, created_at, created_by_issuer, created_by_subject, updated_at) "
                + "VALUES (?, ?, 'VN', 'PRO', 'Pro', now(), 'UTC', 'run', ?, now(), 'test', 'editor', 1, now(), "
                + "'test', 'editor', now())").params(capture, "capture-" + capture, version).update();
        jdbc.sql("INSERT INTO build.capture_hero VALUES (?, ?, ?, 1, 'COLLECTED')")
                .params(capture, ids.get(hero), hero).update();
        jdbc.sql("INSERT INTO build.enchantment_set VALUES (?, ?, now())").params(set, key).update();
        jdbc.sql("INSERT INTO build.build (id, capture_id, hero_id, list_position, spell_id, enchantment_set_id, "
                + "content_key, needs_review, version, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?, false, 1, now())")
                .params(UUID.randomUUID(), capture, ids.get(hero), UUID.randomUUID(), set, key).update();
    }

    private static String code(Map<String, Object> problem) {
        return (String) problem.get("code");
    }

    private static List<GrantedAuthority> writer() {
        return List.of(new SimpleGrantedAuthority("catalog:read"), new SimpleGrantedAuthority("hero:write"));
    }

    private static List<GrantedAuthority> publisher() {
        return List.of(new SimpleGrantedAuthority("catalog:read"), new SimpleGrantedAuthority("hero:write"),
                new SimpleGrantedAuthority("hero:publish"));
    }

    private Map<String, Object> send(MockHttpServletRequestBuilder request, Object body, int status,
            List<GrantedAuthority> authorities) throws Exception {
        request.with(jwt().jwt(token -> token.issuer("https://test.example/issuer").subject("editor"))
                .authorities(authorities));
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        var response = mvc.perform(request).andExpect(status().is(status)).andReturn().getResponse();
        return response.getContentAsString().isEmpty()
                ? Map.of()
                : json.readValue(response.getContentAsString(), Map.class);
    }
}
