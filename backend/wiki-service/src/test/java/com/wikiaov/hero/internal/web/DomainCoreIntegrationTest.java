package com.wikiaov.hero.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.Mockito.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.MutableClock;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.hero.internal.importing.application.HeroImportJobs;
import com.wikiaov.hero.internal.importing.infrastructure.HeroImportWorker;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.MediaUsageProvider;
import com.wikiaov.media.MediaUsageScope;
import com.wikiaov.patch.GameplayContexts;
import jakarta.persistence.EntityManagerFactory;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.hamcrest.Matchers;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.annotation.DirtiesContext.ClassMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DomainCoreIntegrationTest.Beans.class})
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
class DomainCoreIntegrationTest {
    private static final String ROOT = "/api/wiki/v1";
    private static final UUID VN = UUID.fromString("5d5dcd5e-15b9-4d43-884d-111111111111");
    private static final UUID TH = UUID.fromString("5d5dcd5e-15b9-4d43-884d-222222222222");

    @TestConfiguration
    static class Beans {
        @Bean
        @Primary
        MutableClock domainClock() {
            return new MutableClock(Instant.parse("2026-10-15T00:00:00Z"));
        }
    }

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;
    final GameplayContexts contexts;

    @Autowired
    DomainCoreIntegrationTest(GameplayContexts contexts) {
        this.contexts = contexts;
    }

    @Autowired
    MutableClock clock;
    @Autowired
    EntityManagerFactory entityManagers;
    @MockitoBean
    MediaAssets media;
    @Autowired
    List<MediaUsageProvider> usageProviders;
    @Autowired
    HeroImportJobs importJobs;
    private UUID ruleset, variant, patch;
    private final Map<MediaSemanticType, UUID> assets = new EnumMap<>(MediaSemanticType.class);

    @BeforeEach
    void setup() throws Exception {
        clock.set(Instant.parse("2026-10-15T00:00:00Z"));
        jdbc.sql("TRUNCATE hero.import_job").update();
        jdbc.sql("TRUNCATE hero.hero CASCADE").update();
        jdbc.sql("TRUNCATE hero.hero_source_reference").update();
        jdbc.sql("TRUNCATE patch.game_patch,patch.gameplay_ruleset,patch.ranked_season CASCADE").update();
        jdbc.sql("UPDATE patch.region SET lifecycle_state='LOCKED',unavailable_reason='Not verified' WHERE code='TH'")
                .update();
        for (var type : List.of(MediaSemanticType.HERO_HEAD, MediaSemanticType.HERO_PORTRAIT,
                MediaSemanticType.HERO_SPLASH, MediaSemanticType.HERO_SKILL_ICON, MediaSemanticType.HERO_SKIN_ART)) {
            UUID id = UUID.randomUUID();
            assets.put(type, id);
            when(media.find(id)).thenReturn(Optional.of(
                    new MediaAssetReference(id, type, MediaAssetState.ACTIVE, new MediaAssetReference.CurrentVersion(
                            UUID.randomUUID(), "image/webp", 100, 100, "/media/" + id + "/v1.webp"))));
        }
        ruleset = id(send(post(ROOT + "/admin/rulesets"),
                Map.of("code", "AOV-TEST", "description", "Verified test fixture"), 201));
        assign(VN, ruleset, "2026-01-01T00:00:00Z", null, 201);
        patch = id(send(post(ROOT + "/admin/patches"),
                Map.of("code", "patch-test-1", "translations",
                        List.of(Map.of("locale", "vi-VN", "title", "Bản thử nghiệm", "summary", "Dữ liệu kiểm thử"))),
                201));
        variant = id(send(post(ROOT + "/admin/patches/" + patch + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "TEST", "rulesetOrdinal", 1), 201));
        send(post(ROOT + "/admin/patch-variants/" + variant + "/publish"), null, 204);
        release(variant, VN, "2026-01-02T00:00:00Z", 201);
    }

    @Test
    void overviewUsesServerTimeAndKeepsFutureRolloutsSeparate() throws Exception {
        seedImportSeason();
        var futurePatch = id(send(post(ROOT + "/admin/patches"), Map.of("code", "next-patch", "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Next", "summary", "Next patch"))), 201));
        var futureVariant = id(send(post(ROOT + "/admin/patches/" + futurePatch + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "NEXT", "rulesetOrdinal", 2), 201));
        send(post(ROOT + "/admin/patch-variants/" + futureVariant + "/publish"), null, 204);
        release(futureVariant, VN, "2026-12-01T00:00:00Z", 201);
        mvc.perform(get(ROOT + "/admin/publication-overview")).andExpect(status().isUnauthorized());
        mvc.perform(get(ROOT + "/admin/publication-overview")
                .with(jwt().authorities(new SimpleGrantedAuthority("hero:write"))))
                .andExpect(status().isForbidden());
        var overview = send(get(ROOT + "/admin/publication-overview"), null, 200);
        var markets = (List<Map<String, Object>>) overview.get("markets");
        var vn = markets.stream().filter(m -> "VN".equals(m.get("code"))).findFirst().orElseThrow();
        assertThat(vn).containsEntry("currentReleaseId", releaseId(variant).toString());
        assertThat(vn.get("currentSeasonId")).isNotNull();
        var rows = (List<Map<String, Object>>) overview.get("releases");
        assertThat(rows.stream().filter(r -> futureVariant.toString().equals(r.get("variantId"))).findFirst()
                .orElseThrow())
                .containsEntry("phase", "UPCOMING");
        clock.set(Instant.parse("2026-12-01T00:00:00Z"));
        overview = send(get(ROOT + "/admin/publication-overview"), null, 200);
        markets = (List<Map<String, Object>>) overview.get("markets");
        assertThat(markets.stream().filter(m -> "VN".equals(m.get("code"))).findFirst().orElseThrow())
                .containsEntry("currentReleaseId", releaseId(futureVariant).toString());
        mvc.perform(get(ROOT + "/admin/patch-variants/" + variant + "/hero-changes")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        send(get(ROOT + "/admin/publication-overview?unknown=1"), null, 400);
    }

    @Test
    void renamesAPatchInOneLocaleAndKeepsItsCode() throws Exception {
        String title = ROOT + "/admin/patches/" + patch + "/title";
        mvc.perform(put(title).contentType(MediaType.APPLICATION_JSON)
                .content("{\"locale\":\"vi-VN\",\"title\":\"x\"}")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isForbidden());

        send(put(title), Map.of("locale", "vi-VN", "title", "  Điều chỉnh giữa mùa  "), 204);
        send(put(title), Map.of("locale", "en-US", "title", "Mid-season balance"), 204);
        send(put(title), Map.of("locale", "vi-VN", "title", " "), 400);
        send(put(ROOT + "/admin/patches/" + UUID.randomUUID() + "/title"), Map.of("locale", "vi-VN", "title", "x"),
                404);

        var overview = send(get(ROOT + "/admin/publication-overview"), null, 200);
        var row = ((List<Map<String, Object>>) overview.get("variants")).stream()
                .filter(v -> variant.toString().equals(v.get("id"))).findFirst().orElseThrow();
        assertThat(row).containsEntry("patchTitle", "Điều chỉnh giữa mùa").containsEntry("patchCode", "patch-test-1");
        assertThat(jdbc.sql("SELECT summary FROM patch.game_patch_translation WHERE patch_id=? ORDER BY locale")
                .param(patch).query(String.class).list()).containsExactly("", "Dữ liệu kiểm thử");

        send(put(title), Map.of("locale", "en-US", "title", "Mid-season balance", "summary", " Six heroes change. "),
                204);
        send(put(title), Map.of("locale", "th-TH", "title", "ปรับสมดุล", "summary", "ปรับฮีโร่ 6 ตัว"), 204);
        assertThat(jdbc.sql("SELECT summary FROM patch.game_patch_translation WHERE patch_id=? ORDER BY locale")
                .param(patch).query(String.class).list())
                .containsExactly("Six heroes change.", "ปรับฮีโร่ 6 ตัว", "Dữ liệu kiểm thử");
    }

    @Test
    void adminCanResumePatchSetupAndIncompleteHeroPublicationIsRejected() throws Exception {
        mvc.perform(get(ROOT + "/admin/patches")).andExpect(status().isUnauthorized());
        var catalog = send(get(ROOT + "/admin/patches?page=0&size=20"), null, 200);
        assertThat(((List<?>) catalog.get("items"))).hasSize(1);
        var assignments = mvc.perform(get(ROOT + "/admin/regions/" + VN + "/ruleset-assignments")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(assignments).contains("rulesetId", ruleset.toString(), "validFrom");
        var draft = create();
        send(post(path(uuid(draft, "heroId"), id(draft)) + "/publish"),
                Map.of("expectedVersion", 1), 422);
        send(get(ROOT + "/admin/patches?size=101"), null, 400);
    }

    @Test
    void regionalTimelineIsIndependentOfLocaleAndRejectsOverlap() throws Exception {
        assertThat(contexts.resolve("VN", clock.instant()).patchVariantId()).isEqualTo(variant);
        assign(VN, ruleset, "2026-02-01T00:00:00Z", null, 409);
        jdbc.sql("UPDATE patch.region SET lifecycle_state='ACTIVE',unavailable_reason=NULL WHERE id=?").param(TH)
                .update();
        assign(TH, ruleset, "2026-01-01T00:00:00Z", null, 201);
        release(variant, TH, "2026-01-03T00:00:00Z", 201);
        assertThatThrownBy(() -> contexts.resolve("TH", Instant.parse("2026-01-02T12:00:00Z")))
                .hasMessageContaining("No verified gameplay context");
        assertThat(contexts.resolve("VN", Instant.parse("2026-01-02T12:00:00Z")).patchVariantId()).isEqualTo(variant);
        assertThat(contexts.resolve("TH", Instant.parse("2026-01-03T00:00:00Z")).rulesetId()).isEqualTo(ruleset);
        assertThatThrownBy(() -> contexts.resolve("ID", clock.instant())).hasMessageContaining("unavailable");
    }

    @Test
    void publishesObservedAttributesOnlyForTheirPatchWithoutCreatingBaseStats() throws Exception {
        var draft = create();
        var hero = uuid(draft, "heroId");
        var draftId = id(draft);
        var path = path(hero, draftId);
        draft = complete(hero, draftId, draft);
        draft = send(put(path + "/combat-stats"), Map.of("expectedDraftVersion", number(draft, "version"),
                "values", List.of()), 200);
        send(post(path + "/publish"), Map.of("expectedVersion", number(draft, "version")), 422);

        var capture = Map.of("method", "MANUAL_VISUAL_TRANSCRIPTION", "scope", "DISPLAYED_SNAPSHOT_NOT_LEVEL_ONE",
                "values", Map.of("health", 3500, "magicAttack", 0));
        for (String code : List.of("another-patch", "patch-test-1")) {
            var effect = Map.of("effectType", "SOURCE_SNAPSHOT", "metadata",
                    Map.of("patchCode", code, "observedAttributes", capture));
            var skill = Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0,
                    "translations", List.of(Map.of("locale", "vi-VN", "name", "Wave", "description", "Wave")),
                    "effects", List.of(effect));
            draft = send(put(path + "/skills"), Map.of("expectedDraftVersion", number(draft, "version"),
                    "skills", List.of(skill)), 200);
            send(post(path + "/publish"), Map.of("expectedVersion", number(draft, "version")),
                    "patch-test-1".equals(code) ? 200 : 422);
        }

        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.combatStats.values").isEmpty());
    }

    @Test
    void keepsThePercentTheGameShowsBesideArmorAndRefusesAMalformedOne() throws Exception {
        var draft = create();
        var hero = uuid(draft, "heroId");
        var draftId = id(draft);
        var path = path(hero, draftId);
        var version = number(draft, "version");

        send(put(path + "/combat-stats"),
                statBody(version, Map.of("statKey", "HP", "baseValue", 3500, "percentValue", 5,
                        "unit", "POINT")),
                422);
        send(put(path + "/combat-stats"), statBody(version, Map.of("statKey", "ARMOR", "growthPerLevel", 1,
                "percentValue", 5, "unit", "POINT")), 422);
        send(put(path + "/combat-stats"), statBody(version, Map.of("statKey", "ARMOR", "baseValue", 150,
                "percentValue", 101, "unit", "POINT")), 422);

        draft = send(put(path + "/combat-stats"), statBody(version, Map.of("statKey", "ARMOR", "baseValue", 150,
                "percentValue", 20, "unit", "POINT")), 200);

        mvc.perform(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + draftId)
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.combatStats.values[0].baseValue").value(150))
                .andExpect(jsonPath("$.content.combatStats.values[0].percentValue").value(20));

        assertThatThrownBy(() -> jdbc.sql("""
                INSERT INTO hero.hero_combat_stat_value (stats_revision_id, stat_key, percent_value, unit_code)
                VALUES (?, 'MAGIC_DEFENSE', 1, 'POINT')
                """).param(UUID.randomUUID()).update())
                .isInstanceOf(DataAccessException.class);
    }

    private static Map<String, Object> statBody(Number version, Map<String, Object> stat) {
        return Map.of("expectedDraftVersion", version, "values", List.of(stat));
    }

    @Test
    void keepsASkillSummaryBesideItsDescriptionForEditorsAndReaders() throws Exception {
        var draft = create();
        var hero = uuid(draft, "heroId");
        var draftId = id(draft);
        var path = path(hero, draftId);
        draft = complete(hero, draftId, draft);
        var version = number(draft, "version");

        send(put(path + "/skills"), summaryBody(version, "x".repeat(301)), 422);
        send(put(path + "/skills"), summaryBody(version, "Lướt tới.\nHất tung mục tiêu."), 422);

        draft = send(put(path + "/skills"), summaryBody(version, "  Lướt tới và hất tung mục tiêu.  "), 200);

        mvc.perform(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + draftId)
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.skills.skills[0].translations[0].summary")
                        .value("Lướt tới và hất tung mục tiêu."));
        send(post(path + "/publish"), Map.of("expectedVersion", number(draft, "version")), 200);
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.skills.skills[0].description").value("Mô tả đã kiểm chứng"))
                .andExpect(jsonPath("$.content.skills.skills[0].summary").value("Lướt tới và hất tung mục tiêu."));

        var correction = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"), Map.of("rulesetId", ruleset,
                "sourceRevisionId", draftId, "cause", "CONTENT_CORRECTION"), 201);
        var correctionPath = path(hero, id(correction));
        correction = send(put(correctionPath + "/skills"), summaryBody(number(correction, "version"), " "), 200);
        send(post(correctionPath + "/publish"), Map.of("expectedVersion", number(correction, "version")), 200);
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(status().isOk())
                .andExpect(jsonPath("$.revisionId").value(id(correction).toString()))
                .andExpect(jsonPath("$.content.skills.skills[0].summary").doesNotExist());

        assertThat(jdbc.sql("SELECT summary FROM hero.hero_skill_translation ORDER BY summary NULLS LAST")
                .query(String.class).list()).containsExactly("Lướt tới và hất tung mục tiêu.", null, null);
        for (var malformed : List.of(" ", "Lướt tới.\nHất tung mục tiêu.")) {
            assertThatThrownBy(() -> jdbc.sql("""
                    INSERT INTO hero.hero_skill_translation (skill_set_revision_id, skill_key, locale, name,
                        description, summary)
                    VALUES (?, 'skill-1', 'en-US', 'Skill', 'Description', ?)
                    """).param(UUID.randomUUID()).param(malformed).update())
                    .isInstanceOf(DataIntegrityViolationException.class)
                    .hasMessageContaining("hero_skill_translation_summary_check");
        }
    }

    private Map<String, Object> summaryBody(Number version, String summary) {
        return Map.of("expectedDraftVersion", version, "skills",
                List.of(Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0, "iconAssetId",
                        assets.get(MediaSemanticType.HERO_SKILL_ICON), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Chiêu 1", "description", "Mô tả đã kiểm chứng",
                                "summary", summary)),
                        "effects", List.of())));
    }

    @Test
    void completeHeroLifecycleReusesSectionsAndKeepsImmutableResourcesStable() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), draftId = uuid(draft, "id");
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(status().isNotFound());
        draft = complete(hero, draftId, draft);
        long version = number(draft, "version");
        send(post(path(hero, draftId) + "/publish"), Map.of("expectedVersion", version), 200);
        var publicResult = mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.profile.name").value("Nakroth"))
                .andExpect(jsonPath("$.content.profile.sources").doesNotExist()).andReturn();
        String tag = publicResult.getResponse().getHeader("ETag");
        mvc.perform(get(ROOT + "/heroes/" + hero).header("If-None-Match", tag)).andExpect(status().isNotModified());
        mvc.perform(get(ROOT + "/heroes/" + hero).param("locale", "en-US")).andExpect(status().isOk())
                .andExpect(jsonPath("$.context.actualLocale").value("vi-VN"))
                .andExpect(jsonPath("$.context.fallbackApplied").value(true));
        var refs = (Map<String, String>) draft.get("sections");
        String profile = refs.get("profile");
        var section = mvc.perform(get(ROOT + "/hero-profile-revisions/" + profile)).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", Matchers.containsString("immutable")))
                .andReturn();
        assertThatThrownBy(
                () -> jdbc.sql("UPDATE hero.hero_profile_translation SET name='Tampered' WHERE profile_revision_id=?")
                        .param(UUID.fromString(profile)).update())
                .isInstanceOf(DataAccessException.class);
        var correction = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"),
                Map.of("rulesetId", ruleset, "sourceRevisionId", draftId, "cause", "CONTENT_CORRECTION"), 201);
        UUID c = uuid(correction, "id");
        var statUpdate = Map.of("expectedDraftVersion", 1, "values",
                List.of(Map.of("statKey", "HP", "baseValue", 3600, "growthPerLevel", 250, "unit", "POINT")));
        correction = send(put(path(hero, c) + "/combat-stats"), statUpdate, 200);
        mvc.perform(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + c + "/comparison")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AVAILABLE"))
                .andExpect(jsonPath("$.from.id").value(draftId.toString()))
                .andExpect(jsonPath("$.changes[0].section").value("combatStats"))
                .andExpect(jsonPath("$.changes[0].path").value("/values/HP/baseValue"));
        send(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + c + "/comparison?unknown=1"), null, 400);
        send(put(path(hero, c) + "/combat-stats"), statUpdate, 409);
        send(post(path(hero, c) + "/publish"), Map.of("expectedVersion", number(correction, "version")), 200);
        assertThat(((Map<?, ?>) correction.get("sections")).get("profile")).isEqualTo(profile);
        assertThat(((Map<?, ?>) correction.get("sections")).get("combatStats")).isNotEqualTo(refs.get("combatStats"));
        mvc.perform(get(ROOT + "/heroes/" + hero + "/changes")).andExpect(jsonPath("$.items.length()").value(0));
        UUID portrait = assets.get(MediaSemanticType.HERO_PORTRAIT);
        when(media.find(portrait))
                .thenReturn(Optional.of(new MediaAssetReference(portrait, MediaSemanticType.HERO_PORTRAIT,
                        MediaAssetState.ACTIVE, new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/webp",
                                4096, 4096, "/media/new-v2.webp"))));
        var upgraded = mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(status().isOk())
                .andExpect(jsonPath("$.revisionId").value(c.toString())).andReturn();
        assertThat(upgraded.getResponse().getHeader("ETag")).isNotEqualTo(tag);
        var unchanged = mvc.perform(get(ROOT + "/hero-profile-revisions/" + profile)).andExpect(status().isOk())
                .andReturn();
        assertThat(unchanged.getResponse().getHeader("ETag")).isEqualTo(section.getResponse().getHeader("ETag"));
        var usages = usageProviders.stream().flatMap(p -> p.findUsages(portrait).stream()).toList();
        assertThat(usages).anyMatch(u -> u.scope() == MediaUsageScope.CURRENT && u.revisionId().equals(c));
        assertThat(usages).anyMatch(u -> u.scope() == MediaUsageScope.HISTORICAL && u.revisionId().equals(draftId));
    }

    @Test
    @SuppressWarnings("unchecked")
    void galleryShowsEveryVersionsImagesAndImagesAttachedStraightToTheHero() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), draftId = uuid(draft, "id");
        draft = complete(hero, draftId, draft);
        send(post(path(hero, draftId) + "/publish"), Map.of("expectedVersion", number(draft, "version")), 200);
        UUID sticker = UUID.randomUUID(), oldIcon = UUID.randomUUID();
        for (var image : Map.of(sticker, MediaSemanticType.CHIBI_STICKER, oldIcon, MediaSemanticType.HERO_SKILL_ICON)
                .entrySet()) {
            when(media.find(image.getKey())).thenReturn(Optional.of(new MediaAssetReference(image.getKey(),
                    image.getValue(), MediaAssetState.ACTIVE, new MediaAssetReference.CurrentVersion(UUID.randomUUID(),
                            "image/webp", 128, 128, "/media/" + image.getKey() + "/v1.webp"))));
        }
        String gallery = ROOT + "/admin/heroes/" + hero + "/gallery";

        // The published version's images come from the version itself.
        var portrait = image(send(get(gallery), null, 200), assets.get(MediaSemanticType.HERO_PORTRAIT));
        assertThat(portrait).containsEntry("kind", "HERO_ART").containsEntry("current", true)
                .containsEntry("roles", List.of("PORTRAIT")).containsEntry("attachment", null);
        assertThat((List<Map<String, Object>>) portrait.get("versions")).singleElement()
                .satisfies(version -> assertThat(version).containsEntry("revisionId", draftId.toString())
                        .containsEntry("state", "PUBLISHED").containsEntry("current", true));
        assertThat(image(send(get(gallery), null, 200), assets.get(MediaSemanticType.HERO_SKILL_ICON)))
                .containsEntry("kind", "SKILL");

        // Attached images must exist, match their kind and name a real patch; each image is attached once.
        send(post(gallery), Map.of("assetId", sticker, "kind", "SKILL"), 422);
        send(post(gallery), Map.of("assetId", UUID.randomUUID(), "kind", "OTHER"), 422);
        send(post(gallery), Map.of("assetId", oldIcon, "kind", "SKILL", "untilPatchVariantId", UUID.randomUUID()), 422);
        send(post(gallery), Map.of("assetId", oldIcon, "kind", "SKILL", "caption", "x".repeat(501)), 422);
        UUID iconItem = id(send(post(gallery), Map.of("assetId", oldIcon, "kind", "SKILL", "caption", " Old icon ",
                "partKey", "skill-1-1", "untilPatchVariantId", variant), 201));
        send(post(gallery), Map.of("assetId", oldIcon, "kind", "SKILL"), 409);
        UUID stickerItem = id(send(post(gallery), Map.of("assetId", sticker, "kind", "STICKER"), 201));

        var items = (List<Map<String, Object>>) send(get(gallery), null, 200).get("items");
        var icon = image(Map.of("items", items), oldIcon);
        assertThat(icon).containsEntry("kind", "SKILL").containsEntry("current", false)
                .containsEntry("roles", List.of("GALLERY")).containsEntry("partKey", "skill-1-1")
                .containsEntry("versions", List.of());
        assertThat((Map<String, Object>) icon.get("attachment")).containsEntry("id", iconItem.toString())
                .containsEntry("caption", "Old icon").containsEntry("untilPatchVariantId", variant.toString())
                .containsEntry("version", 0);
        assertThat(items.indexOf(icon)).isGreaterThan(items.indexOf(image(Map.of("items", items),
                assets.get(MediaSemanticType.HERO_PORTRAIT))));
        assertThat(usageProviders.stream().flatMap(p -> p.findUsages(oldIcon).stream()))
                .anyMatch(usage -> usage.propertyRole().equals("GALLERY:SKILL") && usage.ownerId().equals(hero));

        // Attachments are edited with the version read, and removing one keeps the image in media.
        assertThat(send(put(gallery + "/" + iconItem),
                Map.of("expectedVersion", 0, "kind", "SKILL", "caption", "Before the rework"), 200))
                .containsEntry("version", 1);
        send(put(gallery + "/" + iconItem), Map.of("expectedVersion", 0, "kind", "SKILL"), 409);
        send(put(gallery + "/" + UUID.randomUUID()), Map.of("expectedVersion", 0, "kind", "SKILL"), 404);
        send(delete(gallery + "/" + stickerItem).param("expectedVersion", "1"), null, 409);
        send(delete(gallery + "/" + stickerItem).param("expectedVersion", "0"), null, 204);
        send(delete(gallery + "/" + stickerItem).param("expectedVersion", "0"), null, 404);
        assertThat(((List<Map<String, Object>>) send(get(gallery), null, 200).get("items")))
                .noneMatch(item -> item.get("assetId").equals(sticker.toString()));
        send(get(gallery).param("unknown", "1"), null, 400);
        send(get(ROOT + "/admin/heroes/" + UUID.randomUUID() + "/gallery"), null, 404);
    }

    @Test
    @SuppressWarnings("unchecked")
    void artStatesListTheLooksOfPublishedHeroesThatHaveTwoStatesOrMore() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), draftId = uuid(draft, "id");
        UUID male = UUID.randomUUID(), female = UUID.randomUUID(), skinState = UUID.randomUUID(),
                sticker = UUID.randomUUID();
        for (var image : Map.of(male, MediaSemanticType.HERO_PORTRAIT, female, MediaSemanticType.HERO_PORTRAIT,
                skinState, MediaSemanticType.HERO_SKIN_ART, sticker, MediaSemanticType.CHIBI_STICKER).entrySet()) {
            when(media.find(image.getKey())).thenReturn(Optional.of(new MediaAssetReference(image.getKey(),
                    image.getValue(), MediaAssetState.ACTIVE, new MediaAssetReference.CurrentVersion(UUID.randomUUID(),
                            "image/webp", 512, 802, "/media/" + image.getKey() + "/v1.webp"))));
        }
        when(media.findAll(any())).thenAnswer(call -> {
            Map<UUID, MediaAssetReference> found = new HashMap<>();
            for (UUID asset : (Collection<UUID>) call.getArgument(0)) {
                media.find(asset).ifPresent(reference -> found.put(asset, reference));
            }
            return found;
        });
        String gallery = ROOT + "/admin/heroes/" + hero + "/gallery";
        String states = ROOT + "/hero-art-states";

        // A state needs a short name and a picture of the hero.
        send(post(gallery), Map.of("assetId", male, "kind", "STATE"), 422);
        send(post(gallery), Map.of("assetId", male, "kind", "STATE", "caption", "x".repeat(41)), 422);
        send(post(gallery), Map.of("assetId", sticker, "kind", "STATE", "caption", "Chibi"), 422);
        send(post(gallery), Map.of("assetId", male, "kind", "STATE", "caption", " Nam "), 201);
        send(post(gallery), Map.of("assetId", female, "kind", "STATE", "caption", "Nữ"), 201);
        send(post(gallery), Map.of("assetId", skinState, "kind", "STATE", "caption", "Dạng 1", "partKey", "skin-1"),
                201);

        // Readers see nothing of a hero before it is published.
        assertThat(looks(send(get(states), null, 200), hero)).isEmpty();

        draft = complete(hero, draftId, draft);
        send(post(path(hero, draftId) + "/publish"), Map.of("expectedVersion", number(draft, "version")), 200);

        // The hero's own look lists its states in gallery order; a skin with one state has nothing to switch to.
        assertThat(looks(send(get(states), null, 200), hero)).singleElement().satisfies(look -> {
            assertThat(look).containsEntry("skinKey", null);
            var list = (List<Map<String, Object>>) look.get("states");
            assertThat(list).extracting(state -> state.get("label")).containsExactly("Nam", "Nữ");
            assertThat((Map<String, Object>) list.get(1).get("image")).containsEntry("assetId", female.toString());
        });
        send(get(states).param("region", "VN"), null, 400);
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> looks(Map<String, Object> body, UUID hero) {
        return ((List<Map<String, Object>>) body.get("items")).stream()
                .filter(look -> look.get("heroId").equals(hero.toString()))
                .toList();
    }

    @Test
    @SuppressWarnings("unchecked")
    void historyKeepsEditorialMomentsAndServesThemInTheReadersLanguageOncePublished() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), draftId = uuid(draft, "id");
        UUID oldArt = assets.get(MediaSemanticType.HERO_SPLASH),
                oldIcon = assets.get(MediaSemanticType.HERO_SKILL_ICON);
        when(media.findAll(any())).thenAnswer(call -> {
            Map<UUID, MediaAssetReference> found = new HashMap<>();
            for (UUID asset : (Collection<UUID>) call.getArgument(0)) {
                media.find(asset).ifPresent(reference -> found.put(asset, reference));
            }
            return found;
        });
        String history = ROOT + "/admin/heroes/" + hero + "/history";
        String publicHistory = ROOT + "/heroes/" + hero + "/history";
        var replaced = Map.of("kind", "REPLACED", "happenedOn", "2023-07-19", "formerName", " Batman ",
                "patchVariantId", variant, "sourceUrl", "https://liquipedia.net/honorofkings/Batman",
                "texts", List.of(Map.of("locale", "vi-VN", "title", " Thay cho Batman ", "body", "Kế thừa bộ chiêu."),
                        Map.of("locale", "en-US", "title", "Replaced Batman")),
                "images", List.of(Map.of("assetId", oldArt, "label", "Batman"), Map.of("assetId", oldIcon)));

        // A replaced or renamed hero names its former self, other moments do not; links, patches and images are checked.
        send(post(history), Map.of("kind", "REPLACED", "happenedOn", "2023-07-19",
                "texts", List.of(Map.of("locale", "vi-VN", "title", "x"))), 422);
        send(post(history), Map.of("kind", "MOMENT", "happenedOn", "2023-07-19", "formerName", "Batman",
                "texts", List.of(Map.of("locale", "vi-VN", "title", "x"))), 422);
        send(post(history), Map.of("kind", "MOMENT", "happenedOn", "2023-07-19", "sourceUrl", "ftp://x",
                "texts", List.of(Map.of("locale", "vi-VN", "title", "x"))), 422);
        send(post(history), Map.of("kind", "MOMENT", "happenedOn", "2023-07-19", "patchVariantId", UUID.randomUUID(),
                "texts", List.of(Map.of("locale", "vi-VN", "title", "x"))), 422);
        send(post(history), Map.of("kind", "MOMENT", "happenedOn", "2023-07-19", "images",
                List.of(Map.of("assetId", UUID.randomUUID())), "texts",
                List.of(Map.of("locale", "vi-VN", "title", "x"))),
                422);
        send(post(history), Map.of("kind", "MOMENT", "happenedOn", "2023-07-19", "texts",
                List.of(Map.of("locale", "vi-VN", "title", "x"), Map.of("locale", "vi-VN", "title", "y"))), 422);
        send(post(history), Map.of("kind", "MOMENT", "happenedOn", "2023-07-19", "texts", List.of()), 400);
        // Only an old look may leave out when it happened, when no source gives the day of the redraw.
        send(post(history), Map.of("kind", "MOMENT", "texts", List.of(Map.of("locale", "vi-VN", "title", "x"))), 422);
        // A picture may name the hero's skin it shows, so the Wiki calls it by that skin's name; it must be the hero's.
        jdbc.sql("INSERT INTO hero.hero_skin (hero_id, skin_key, created_at) VALUES (?, ?, now())")
                .params(hero, "nakroth-mac-dinh-1").update();
        send(post(history), Map.of("kind", "NEW_LOOK", "texts", List.of(Map.of("locale", "vi-VN", "title", "x")),
                "images", List.of(Map.of("assetId", oldArt, "skinKey", "airi-mac-dinh-1"))), 422);
        UUID undated = id(send(post(history), Map.of("kind", "NEW_LOOK", "datePrecision", "YEAR", "sourceUrl",
                "https://liquipedia.net/honorofkings/Airi", "texts",
                List.of(Map.of("locale", "vi-VN", "title", "Ảnh trước khi vẽ lại")), "images",
                List.of(Map.of("assetId", oldArt, "label", "2017–2018", "skinKey", " nakroth-mac-dinh-1 "))), 201));
        UUID moment = id(send(post(history), Map.of("kind", "MOMENT", "happenedOn", "2024-05-20", "datePrecision",
                "MONTH", "texts", List.of(Map.of("locale", "vi-VN", "title", "Giải đấu đầu tiên"))), 201));
        UUID entry = id(send(post(history), replaced, 201));

        var items = (List<Map<String, Object>>) send(get(history), null, 200).get("items");
        assertThat(items).extracting(item -> item.get("id"))
                .containsExactly(entry.toString(), moment.toString(), undated.toString());
        assertThat(items.get(2)).containsEntry("happenedOn", null).containsEntry("datePrecision", null);
        assertThat((List<Map<String, Object>>) items.get(2).get("images")).singleElement()
                .satisfies(image -> assertThat(image).containsEntry("label", "2017–2018")
                        .containsEntry("skinKey", "nakroth-mac-dinh-1"));
        assertThat(items.getFirst()).containsEntry("kind", "REPLACED").containsEntry("formerName", "Batman")
                .containsEntry("happenedOn", "2023-07-19").containsEntry("datePrecision", "DAY")
                .containsEntry("patchVariantId", variant.toString()).containsEntry("version", 0);
        assertThat((List<Map<String, Object>>) items.getFirst().get("texts")).extracting(text -> text.get("locale"))
                .containsExactly("en-US", "vi-VN");
        assertThat((List<Map<String, Object>>) items.getFirst().get("images"))
                .extracting(image -> image.get("assetId"), image -> image.get("label"))
                .containsExactly(tuple(oldArt.toString(), "Batman"), tuple(oldIcon.toString(), null));
        assertThat((List<Map<String, Object>>) items.getFirst().get("images"))
                .allSatisfy(image -> assertThat(image).containsEntry("skinKey", null));
        assertThat(items.get(1)).containsEntry("happenedOn", "2024-05-01").containsEntry("datePrecision", "MONTH");
        assertThat(usageProviders.stream().flatMap(p -> p.findUsages(oldIcon).stream()))
                .anyMatch(usage -> usage.propertyRole().equals("HISTORY:REPLACED") && usage.ownerId().equals(hero));

        // Readers see nothing until the hero is published, then the moments in their language.
        mvc.perform(get(publicHistory)).andExpect(status().isNotFound());
        draft = complete(hero, draftId, draft);
        send(post(path(hero, draftId) + "/publish"), Map.of("expectedVersion", number(draft, "version")), 200);
        var english = json.readValue(mvc.perform(get(publicHistory).param("locale", "en-US"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), Map.class);
        var shown = (List<Map<String, Object>>) english.get("items");
        assertThat(shown.getFirst()).containsEntry("locale", "en-US").containsEntry("title", "Replaced Batman")
                .containsEntry("body", "").containsEntry("formerName", "Batman");
        assertThat((List<Map<String, Object>>) shown.getFirst().get("images")).hasSize(2)
                .first().satisfies(image -> assertThat((Map<String, Object>) image.get("asset"))
                        .containsEntry("assetId", oldArt.toString()));
        assertThat(shown.get(1)).containsEntry("locale", "vi-VN").containsEntry("title", "Giải đấu đầu tiên");
        assertThat(shown.get(2)).containsEntry("kind", "NEW_LOOK").doesNotContainKeys("happenedOn", "datePrecision");
        assertThat((List<Map<String, Object>>) shown.get(2).get("images")).singleElement()
                .satisfies(image -> assertThat(image).containsEntry("skinKey", "nakroth-mac-dinh-1"));
        assertThat((List<Map<String, Object>>) shown.getFirst().get("images"))
                .allSatisfy(image -> assertThat(image).containsEntry("skinKey", null));
        mvc.perform(get(publicHistory).param("unknown", "1")).andExpect(status().isBadRequest());
        mvc.perform(get(publicHistory).param("locale", "vietnamese")).andExpect(status().isBadRequest());

        // Entries are rewritten whole with the version read; removing one keeps its pictures in media.
        assertThat(send(put(history + "/" + entry), Map.of("expectedVersion", 0, "kind", "REPLACED",
                "happenedOn", "2023-07-18", "formerName", "Batman", "texts",
                List.of(Map.of("locale", "vi-VN", "title", "Thay cho Batman")), "images",
                List.of(Map.of("assetId", oldIcon), Map.of("assetId", oldArt))), 200)).containsEntry("version", 1);
        assertThat((List<Map<String, Object>>) ((List<Map<String, Object>>) send(get(history), null, 200)
                .get("items")).getFirst().get("images")).extracting(image -> image.get("assetId"))
                .containsExactly(oldIcon.toString(), oldArt.toString());
        send(put(history + "/" + entry), Map.of("expectedVersion", 0, "kind", "MOMENT", "happenedOn", "2023-07-18",
                "texts", List.of(Map.of("locale", "vi-VN", "title", "x"))), 409);
        send(put(history + "/" + UUID.randomUUID()), Map.of("expectedVersion", 0, "kind", "MOMENT",
                "happenedOn", "2023-07-18", "texts", List.of(Map.of("locale", "vi-VN", "title", "x"))), 404);
        send(delete(history + "/" + entry).param("expectedVersion", "0"), null, 409);
        send(delete(history + "/" + entry).param("expectedVersion", "1"), null, 204);
        send(delete(history + "/" + entry).param("expectedVersion", "1"), null, 404);
        assertThat(usageProviders.stream().flatMap(p -> p.findUsages(oldIcon).stream()))
                .noneMatch(usage -> usage.propertyRole().startsWith("HISTORY:"));
        send(get(history).param("unknown", "1"), null, 400);
        send(get(ROOT + "/admin/heroes/" + UUID.randomUUID() + "/history"), null, 404);
        mvc.perform(get(ROOT + "/heroes/" + UUID.randomUUID() + "/history")).andExpect(status().isNotFound());
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> image(Map<String, Object> gallery, UUID assetId) {
        return ((List<Map<String, Object>>) gallery.get("items")).stream()
                .filter(item -> item.get("assetId").equals(assetId.toString())).findFirst().orElseThrow();
    }

    @Test
    void draftVisibilityDiscardValidationAndPermissions() throws Exception {
        var d = create();
        UUID hero = uuid(d, "heroId"), id = uuid(d, "id");
        send(post(path(hero, id) + "/publish"), Map.of("expectedVersion", 1), 422);
        send(put(path(hero, id) + "/media-bindings"),
                Map.of("expectedDraftVersion", 1, "bindings",
                        Map.of("HEAD", assets.get(MediaSemanticType.HERO_PORTRAIT), "PORTRAIT",
                                assets.get(MediaSemanticType.HERO_PORTRAIT), "SPLASH",
                                assets.get(MediaSemanticType.HERO_SPLASH))),
                422);
        mvc.perform(
                post(path(hero, id) + "/publish").with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":1}"))
                .andExpect(status().isForbidden());
        mvc.perform(get(ROOT + "/admin/heroes/" + hero + "/drafts/" + id)).andExpect(status().isUnauthorized());
        var discarded = send(post(path(hero, id) + "/discard"), Map.of("expectedVersion", 1), 200);
        assertThat(discarded.get("state")).isEqualTo("DISCARDED");
        send(post(path(hero, id) + "/publish"), Map.of("expectedVersion", 2), 409);
        mvc.perform(get(ROOT + "/hero-profile-revisions/" + ((Map<?, ?>) d.get("sections")).get("profile")))
                .andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/heroes?regoin=VN")).andExpect(status().isBadRequest());
    }

    @Test
    void patchChangesAreExplicitAndQueryableInBothDirections() throws Exception {
        var baseline = create();
        UUID hero = uuid(baseline, "heroId"), original = uuid(baseline, "id");
        baseline = complete(hero, original, baseline);
        send(post(path(hero, original) + "/publish"), Map.of("expectedVersion", number(baseline, "version")), 200);
        UUID patch2 = id(send(post(ROOT + "/admin/patches"), Map.of("code", "patch-test-2", "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Hai", "summary", ""))), 201));
        UUID v2 = id(send(post(ROOT + "/admin/patches/" + patch2 + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "TEST", "rulesetOrdinal", 2), 201));
        send(post(ROOT + "/admin/patch-variants/" + v2 + "/publish"), null, 204);
        var fork = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"), Map.of("rulesetId", ruleset,
                "sourceRevisionId", original, "cause", "GAME_PATCH", "effectiveFromPatchVariantId", v2), 201);
        UUID id = uuid(fork, "id");
        fork = send(put(path(hero, id) + "/combat-stats"), Map.of("expectedDraftVersion", 1, "values",
                List.of(Map.of("statKey", "HP", "baseValue", 3600, "unit", "POINT"))), 200);
        fork = send(put(path(hero, id) + "/skills"), Map.of("expectedDraftVersion", number(fork, "version"), "skills",
                List.of(Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0, "iconAssetId",
                        assets.get(MediaSemanticType.HERO_SKILL_ICON), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Chiêu 1", "description", "Mô tả mới đã kiểm chứng")),
                        "effects", List.of()))),
                200);
        send(post(path(hero, id) + "/publish"), Map.of("expectedVersion", number(fork, "version")), 200);
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(jsonPath("$.revisionId").value(original.toString()));
        var change = Map.of("heroId", hero, "fromHeroRevisionId", original, "toHeroRevisionId", id,
                "summaryTranslations", List.of(Map.of("locale", "vi-VN", "summary", "Tăng máu")), "changes",
                List.of(Map.of("type", "STAT", "statKey", "HP", "oldValue", 3500, "newValue", 3600, "unit", "POINT",
                        "changeKind", "BUFF"),
                        Map.of("type", "SKILL", "skillKey", "skill-1", "fieldKey", "description", "oldValue",
                                "Mô tả đã kiểm chứng", "newValue", "Mô tả mới đã kiểm chứng", "changeKind", "BUFF")));
        send(post(ROOT + "/admin/patch-variants/" + v2 + "/hero-changes"), change, 201);
        send(post(ROOT + "/admin/patch-variants/" + v2 + "/hero-changes"), change, 409);
        release(v2, VN, "2026-10-16T00:00:00Z", 201);
        clock.set(Instant.parse("2026-10-16T00:00:01Z"));
        mvc.perform(get(ROOT + "/heroes/" + hero + "/changes")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].changes[0].type").value("HERO_STAT_CHANGE"))
                .andExpect(jsonPath("$.items[0].changes[0].oldValue").value(3500))
                .andExpect(jsonPath("$.items[0].changes[0].newValue").value(3600))
                .andExpect(jsonPath("$.items[0].changes[1].type").value("HERO_SKILL_CHANGE"))
                .andExpect(jsonPath("$.items[0].changes[1].skillKey").value("skill-1"))
                .andExpect(jsonPath("$.items[0].changes[1].oldValue").value("Mô tả đã kiểm chứng"))
                .andExpect(jsonPath("$.items[0].changes[1].newValue").value("Mô tả mới đã kiểm chứng"));
        mvc.perform(get(ROOT + "/patches/" + patch2 + "/changes")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].heroId").value(hero.toString()));

        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(jsonPath("$.revisionId").value(id.toString()));

        // Each sentence gets its own words per language; the recorded ones stay beside them and in Vietnamese (ADR-094).
        String english = ROOT + "/admin/hero-change-texts/en-US";
        var words = Map.of("texts", List.of(Map.of("source", "Tăng máu", "text", " More health "),
                Map.of("source", "Mô tả mới đã kiểm chứng", "text", "New checked description")));
        mvc.perform(put(english).contentType(MediaType.APPLICATION_JSON)
                .content("{\"texts\":[{\"source\":\"x\",\"text\":\"y\"}]}")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isForbidden());
        assertThat(send(put(english), words, 200)).containsEntry("written", 2).containsEntry("unchanged", 0);
        assertThat(send(put(english), words, 200)).containsEntry("written", 0).containsEntry("unchanged", 2);
        send(put(ROOT + "/admin/hero-change-texts/vi-VN"), words, 422);
        send(put(english), Map.of("texts", List.of()), 400);
        for (String path : List.of("/patches/" + patch2 + "/changes", "/heroes/" + hero + "/changes")) {
            var translated = read(ROOT + path + "?locale=en-US").path("items").get(0);
            assertThat(translated.path("summary").asString()).isEqualTo("More health");
            assertThat(translated.path("actualLocale").asString()).isEqualTo("en-US");
            var line = translated.path("changes").get(1);
            assertThat(line.path("newValue").asString()).isEqualTo("Mô tả mới đã kiểm chứng");
            assertThat(names(line.path("translation"))).containsExactly("newValue");
            assertThat(line.path("translation").path("newValue").asString()).isEqualTo("New checked description");
            // A language without words of its own reads the English ones; Vietnamese readers get what is recorded.
            assertThat(read(ROOT + path + "?locale=th-TH").path("items").get(0).path("actualLocale").asString())
                    .isEqualTo("en-US");
            var recorded = read(ROOT + path).path("items").get(0);
            assertThat(recorded.path("summary").asString()).isEqualTo("Tăng máu");
            assertThat(recorded.path("changes").get(1).has("translation")).isFalse();
        }
        assertThat(read(ROOT + "/admin/patch-variants/" + v2 + "/hero-changes?locale=en-US").get(0).path("summary")
                .asString()).isEqualTo("Tăng máu");
        assertThat(send(put(english), Map.of("texts", List.of(Map.of("source", "Tăng máu", "text", ""))), 200))
                .containsEntry("removed", 1);
        assertThat(read(ROOT + "/patches/" + patch2 + "/changes?locale=en-US").path("items").get(0).path("summary")
                .asString()).isEqualTo("Tăng máu");
    }

    @Test
    void heroCatalogFiltersOnlyCuratedChangesAndKeepsAllSeasonPatchesInGameplayOrder() throws Exception {
        var baseline = create();
        UUID hero = uuid(baseline, "heroId"), baselineId = id(baseline);
        baseline = complete(hero, baselineId, baseline);
        baseline = send(post(path(hero, baselineId) + "/publish"), Map.of("expectedVersion", baseline.get("version")),
                200);
        UUID season = id(send(post(ROOT + "/admin/seasons"),
                Map.of("code", "catalog-season", "displayName", "Catalog season"), 201));
        UUID first = id(send(post(ROOT + "/admin/season-patches"), Map.of("seasonId", season, "rulesetId", ruleset,
                "patch", Map.of("code", "catalog-first", "translations",
                        List.of(Map.of("locale", "vi-VN", "title", "First", "summary", "")))),
                201));
        UUID second = id(send(post(ROOT + "/admin/season-patches"), Map.of("seasonId", season, "rulesetId", ruleset,
                "patch", Map.of("code", "catalog-second", "translations",
                        List.of(Map.of("locale", "vi-VN", "title", "Second", "summary", "")))),
                201));
        send(post(ROOT + "/admin/patch-variants/" + first + "/publish"), null, 204);
        send(post(ROOT + "/admin/patch-variants/" + second + "/publish"), null, 204);
        clock.set(Instant.parse("2026-10-15T01:00:00Z"));
        var buff = catalogPatchRevision(baseline, first, 3600, "First patch name");
        clock.set(Instant.parse("2026-10-15T02:00:00Z"));
        var nerf = catalogPatchRevision(buff, second, 3400, "Current patch name");
        assertThat(send(get(ROOT + "/admin/heroes?seasonId=" + season), null, 200).get("totalElements")).isEqualTo(0);
        clock.set(Instant.parse("2026-10-15T03:00:00Z"));
        UUID newerChange = id(send(post(ROOT + "/admin/patch-variants/" + second + "/hero-changes"), Map.of(
                "heroId", hero, "fromHeroRevisionId", buff.get("id"), "toHeroRevisionId", nerf.get("id"),
                "summaryTranslations",
                List.of(Map.of("locale", "vi-VN", "summary", "Giảm máu"),
                        Map.of("locale", "en-US", "summary", "Reduced health")),
                "changes", List.of(Map.of("type", "STAT", "changeKind", "NERF", "statKey", "HP", "oldValue", 3600,
                        "newValue", 3400, "unit", "POINT"),
                        Map.of("type", "MECHANIC", "changeKind", "ADJUSTMENT", "mechanicKey", "fixture", "description",
                                "Synthetic adjustment"),
                        Map.of("type", "OTHER", "changeKind", "REWORK", "description", "Synthetic rework"))),
                201));
        clock.set(Instant.parse("2026-10-15T04:00:00Z"));
        UUID olderChange = id(send(post(ROOT + "/admin/patch-variants/" + first + "/hero-changes"), Map.of(
                "heroId", hero, "fromHeroRevisionId", baselineId, "toHeroRevisionId", buff.get("id"),
                "summaryTranslations", List.of(Map.of("locale", "vi-VN", "summary", "Tăng máu")),
                "changes", List.of(Map.of("type", "STAT", "changeKind", "BUFF", "statKey", "HP", "oldValue", 3500,
                        "newValue", 3600, "unit", "POINT"))),
                201));
        clock.set(Instant.parse("2026-10-15T05:00:00Z"));
        var observed = send(post(ROOT + "/admin/heroes"),
                Map.of("code", "airi", "name", "Earlier name", "initialLocale", "vi-VN",
                        "rulesetId", ruleset, "contextId", first),
                201);
        clock.set(Instant.parse("2026-10-15T06:00:00Z"));
        send(put(path(uuid(observed, "heroId"), id(observed)) + "/profile"),
                Map.of("expectedDraftVersion", observed.get("version"),
                        "translations", List.of(Map.of("locale", "vi-VN", "name", "New Airi 100%")), "roles",
                        List.of()),
                200);
        var all = send(get(ROOT + "/admin/heroes?sort=edited-desc"), null, 200);
        var allRows = (List<Map<String, Object>>) all.get("items");
        assertThat(all.get("totalElements")).isEqualTo(2);
        assertThat(allRows.getFirst()).containsEntry("code", "airi").containsEntry("lastEditedAt",
                "2026-10-15T06:00:00Z");
        assertThat((List<?>) allRows.getFirst().get("gameplayChanges")).isEmpty();
        var changes = (List<Map<String, Object>>) allRows.get(1).get("gameplayChanges");
        assertThat(changes).hasSize(1);
        assertThat(changes.getFirst()).containsEntry("id", newerChange.toString());
        assertThat(allRows.get(1)).containsEntry("lastEditedAt", "2026-10-15T02:00:00Z");
        var scoped = send(get(ROOT + "/admin/heroes?seasonId=" + season + "&locale=en-US"), null, 200);
        assertThat(scoped.get("totalElements")).isEqualTo(1);
        changes = (List<Map<String, Object>>) ((List<Map<String, Object>>) scoped.get("items")).getFirst()
                .get("gameplayChanges");
        assertThat(changes).extracting(change -> change.get("id")).containsExactly(newerChange.toString(),
                olderChange.toString());
        assertThat(changes.getFirst()).containsEntry("summary", "Reduced health").containsEntry("actualLocale",
                "en-US");
        assertThat(changes.getFirst().get("changeKinds")).isEqualTo(List.of("NERF", "ADJUSTMENT", "REWORK"));
        assertThat(changes.getFirst().get("overallKind")).isNull();
        send(put(ROOT + "/admin/hero-changes/" + newerChange + "/assessment"),
                Map.of("kind", "BUFF", "expectedVersion", 0), 200);
        send(put(ROOT + "/admin/hero-changes/" + newerChange + "/assessment"),
                Map.of("kind", "NERF", "expectedVersion", 0), 409);

        // The developer's reason is editorial text per locale: set, refused on a stale version, read with the
        // change set, unchanged without a new version when resent, and removed by a blank text.
        String reasonPath = ROOT + "/admin/hero-changes/" + newerChange + "/reasons/vi-VN";
        send(put(ROOT + "/admin/hero-changes/" + newerChange + "/reasons/vi_VN"),
                Map.of("reason", "Lý do", "expectedVersion", 0), 422);
        send(put(reasonPath), Map.of("reason", "x".repeat(4001), "expectedVersion", 0), 422);
        send(put(ROOT + "/admin/hero-changes/" + UUID.randomUUID() + "/reasons/vi-VN"),
                Map.of("reason", "Lý do", "expectedVersion", 0), 404);
        assertThat(send(put(reasonPath), Map.of("reason", "  Tướng quá mạnh đầu trận.  ", "expectedVersion", 0),
                200)).containsEntry("locale", "vi-VN").containsEntry("reason", "Tướng quá mạnh đầu trận.")
                .containsEntry("version", 1);
        send(put(reasonPath), Map.of("reason", "Khác", "expectedVersion", 0), 409);
        assertThat(send(put(reasonPath), Map.of("reason", "Tướng quá mạnh đầu trận.", "expectedVersion", 1), 200))
                .containsEntry("version", 1);
        assertThat((Map<String, Object>) heroChanges(second).getFirst().get("reason"))
                .containsEntry("text", "Tướng quá mạnh đầu trận.").containsEntry("locale", "vi-VN")
                .containsEntry("version", 1);
        assertThat(send(put(reasonPath), Map.of("reason", " ", "expectedVersion", 1), 200))
                .containsEntry("reason", null).containsEntry("version", 0);
        assertThat(heroChanges(second).getFirst()).doesNotContainKey("reason");
        assertThat(send(put(reasonPath), Map.of("reason", "Giảm sức mạnh đầu trận.", "expectedVersion", 0), 200))
                .containsEntry("version", 1);
        assertThat(send(put(reasonPath), Map.of("reason", "Giảm sức mạnh giữa trận.", "expectedVersion", 1), 200))
                .containsEntry("reason", "Giảm sức mạnh giữa trận.").containsEntry("version", 2);
        assertThat(jdbc.sql("SELECT count(*) FROM access.audit_event WHERE aggregate_id=? AND "
                + "action IN ('HERO_PATCH_REASON_SET','HERO_PATCH_REASON_REMOVED')").param(hero).query(Long.class)
                .single()).isEqualTo(4L);

        // A mechanic change takes, once and later, what it did before; the recorded change itself stays as it was.
        var mechanic = changeOfType(heroChanges(second).getFirst(), "HERO_MECHANIC_CHANGE");
        var stat = changeOfType(heroChanges(second).getFirst(), "HERO_STAT_CHANGE");
        assertThat(mechanic).containsEntry("previous", null);
        String previousPath = ROOT + "/admin/hero-changes/" + newerChange + "/mechanics/" + mechanic.get("id")
                + "/previous";
        send(post(previousPath), Map.of("description", "Earlier behaviour", "sourceUrl", "ftp://example.org/old"), 422);
        send(post(previousPath), Map.of("description", "  ", "sourceUrl", "https://example.org/old"), 422);
        send(post(previousPath), Map.of("description", "x".repeat(4001), "sourceUrl", "https://example.org/old"), 422);
        send(post(ROOT + "/admin/hero-changes/" + newerChange + "/mechanics/" + stat.get("id") + "/previous"),
                Map.of("description", "Not a mechanic", "sourceUrl", "https://example.org/old"), 404);
        send(post(ROOT + "/admin/hero-changes/" + olderChange + "/mechanics/" + mechanic.get("id") + "/previous"),
                Map.of("description", "Another change set", "sourceUrl", "https://example.org/old"), 404);
        assertThat(send(post(previousPath),
                Map.of("description", " Earlier behaviour ", "sourceUrl", "https://example.org/old?oldid=1"), 201))
                .containsEntry("id", mechanic.get("id"));
        send(post(previousPath), Map.of("description", "Second time", "sourceUrl", "https://example.org/old"), 409);
        var recordedMechanic = changeOfType(heroChanges(second).getFirst(), "HERO_MECHANIC_CHANGE");
        assertThat(recordedMechanic).containsEntry("description", "Synthetic adjustment");
        assertThat((Map<String, Object>) recordedMechanic.get("previous"))
                .containsEntry("description", "Earlier behaviour")
                .containsEntry("sourceUrl", "https://example.org/old?oldid=1")
                .containsEntry("recordedAt", "2026-10-15T06:00:00Z");
        assertThatThrownBy(() -> jdbc.sql("UPDATE hero.hero_mechanic_change_previous SET description = 'changed'")
                .update()).hasMessageContaining("append only");
        assertThat(jdbc.sql("SELECT count(*) FROM access.audit_event WHERE aggregate_id=? AND "
                + "action='HERO_MECHANIC_PREVIOUS_RECORDED'").param(hero).query(Long.class).single()).isEqualTo(1L);
        var assessed = send(get(ROOT + "/admin/heroes?patchVariantId=" + second), null, 200);
        var assessedHero = (Map<String, Object>) ((List<?>) assessed.get("items")).getFirst();
        var assessedChange = (Map<String, Object>) ((List<?>) assessedHero.get("gameplayChanges")).getFirst();
        assertThat(assessedChange).containsEntry("overallKind", "BUFF");
        assertThat(assessedChange.get("changeKinds")).isEqualTo(List.of("NERF", "ADJUSTMENT", "REWORK"));
        assertThat(changes.get(1)).containsEntry("summary", "Tăng máu").containsEntry("actualLocale", "vi-VN");
        var exact = send(get(ROOT + "/admin/heroes?seasonId=" + season + "&patchVariantId=" + first), null, 200);
        changes = (List<Map<String, Object>>) ((List<Map<String, Object>>) exact.get("items")).getFirst()
                .get("gameplayChanges");
        assertThat(changes).hasSize(1);
        assertThat(changes.getFirst()).containsEntry("id", olderChange.toString());
        assertThat(send(get(ROOT + "/admin/heroes").param("q", "new airi").param("size", "1"), null, 200)
                .get("totalElements")).isEqualTo(1);
        assertThat(send(get(ROOT + "/admin/heroes").param("q", "Earlier name"), null, 200).get("totalElements"))
                .isEqualTo(0);
        assertThat(send(get(ROOT + "/admin/heroes").param("q", "%"), null, 200).get("totalElements")).isEqualTo(1);
        assertThat(send(get(ROOT + "/admin/heroes").param("q", "First patch name"), null, 200)
                .get("totalElements")).isEqualTo(0);
        assertThat(send(get(ROOT + "/admin/heroes").param("seasonId", season.toString())
                .param("q", "First patch name"), null, 200).get("totalElements")).isEqualTo(0);
        assertThat(send(get(ROOT + "/admin/heroes").param("patchVariantId", first.toString())
                .param("q", "First patch name"), null, 200).get("totalElements")).isEqualTo(1);
        assertThat(send(get(ROOT + "/admin/heroes?q=_"), null, 200).get("totalElements")).isEqualTo(0);
        assertThat(send(get(ROOT + "/admin/heroes?seasonId=" + season + "&q=airi"), null, 200).get("totalElements"))
                .isEqualTo(0);
        assertThat(send(get(ROOT + "/admin/heroes?page=1&size=1"), null, 200).get("totalElements")).isEqualTo(2);
        send(get(ROOT + "/admin/heroes?seasonId=" + season + "&patchVariantId=" + variant), null, 422);
        send(get(ROOT + "/admin/heroes?sort=unknown"), null, 400);
        send(get(ROOT + "/admin/heroes?q=" + "a".repeat(101)), null, 400);
        send(get(ROOT + "/admin/heroes?unknown=1"), null, 400);

        clock.set(Instant.parse("2026-10-15T07:00:00Z"));
        var correction = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"),
                Map.of("rulesetId", ruleset, "sourceRevisionId", baselineId,
                        "cause", "CONTENT_CORRECTION", "effectiveFromPatchVariantId", variant),
                201);
        send(put(path(hero, id(correction)) + "/profile"),
                Map.of("expectedDraftVersion", correction.get("version"), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Historical backfill")),
                        "roles", List.of("ASSASSIN")),
                200);
        var atBaseline = send(get(ROOT + "/admin/heroes").param("patchVariantId", variant.toString())
                .param("includeUnchanged", "true"), null, 200);
        mvc.perform(get(ROOT + "/admin/patch-variants/" + variant + "/hero-stat-samples")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].heroId").value(hero.toString())).andExpect(jsonPath("$[0].draft").value(true))
                .andExpect(jsonPath("$[0].roles[0]").value("ASSASSIN"))
                .andExpect(jsonPath("$[0].baseStats.HP.value").isNumber());
        assertThat(atBaseline.get("totalElements")).isEqualTo(1);
        assertThat(send(get(ROOT + "/admin/heroes").param("patchVariantId", first.toString())
                .param("includeUnchanged", "true").param("q", "Current patch name"), null, 200)
                .get("totalElements")).isEqualTo(0);
        var atFirst = send(get(ROOT + "/admin/heroes").param("patchVariantId", first.toString())
                .param("includeUnchanged", "true").param("q", "First patch name"), null, 200);
        assertThat(atFirst.get("totalElements")).isEqualTo(1);
        var inheritedRows = (List<Map<String, Object>>) atBaseline.get("items");
        assertThat((List<?>) inheritedRows.getFirst().get("gameplayChanges")).isEmpty();
        assertThat(((List<Map<String, Object>>) inheritedRows.getFirst().get("revisions")))
                .extracting(row -> row.get("id")).containsExactly(baselineId.toString());
        assertThat(send(get(ROOT + "/admin/heroes").param("q", "Historical backfill"), null, 200)
                .get("totalElements")).isEqualTo(0);
        assertThat(send(get(ROOT + "/admin/heroes").param("q", "Current patch name"), null, 200).get("totalElements"))
                .isEqualTo(1);
        assertThat(send(get(ROOT + "/admin/heroes").param("seasonId", season.toString())
                .param("q", "Historical backfill"), null, 200).get("totalElements")).isEqualTo(0);
    }

    @Test
    void patchNotesRecordPastChangesWithoutSnapshotsAndDeriveTheDataAtEachPatch() throws Exception {
        var baseline = create();
        UUID hero = uuid(baseline, "heroId"), baselineId = id(baseline);
        baseline = complete(hero, baselineId, baseline);
        baseline = send(post(path(hero, baselineId) + "/publish"), Map.of("expectedVersion", baseline.get("version")),
                200);
        UUID season = id(send(post(ROOT + "/admin/seasons"),
                Map.of("code", "notes-season", "displayName", "Notes season"), 201));
        UUID past = notesPatch(season, "notes-past");
        UUID current = notesPatch(season, "notes-current");
        var observed = catalogPatchRevision(baseline, current, 3700, "Current patch name");

        Map<String, Object> stat = Map.of("type", "STAT", "changeKind", "BUFF", "statKey", "HP", "oldValue", 3500,
                "newValue", 3600, "unit", "POINT");
        Map<String, Object> skill = Map.of("type", "SKILL", "changeKind", "ADJUSTMENT", "skillKey", "skill-1",
                "fieldKey", "cooldown", "oldValue", "10", "newValue", "8");
        var notes = notes(hero, List.of(stat, skill));
        // A change keeps no link of its own: it cites the links of its patch (ADR-016, 2026-12-03).
        var ownLink = new HashMap<>(notes);
        ownLink.put("sourceUrl", "https://example.org/patch-notes");
        send(post(ROOT + "/admin/patch-variants/" + past + "/hero-changes"), ownLink, 400);
        send(post(ROOT + "/admin/patch-variants/" + past + "/hero-changes"), notes(hero, List.of(Map.of("type", "STAT",
                "changeKind", "BUFF", "statKey", "HP", "newValue", 3600, "unit", "POINT"))), 422);
        send(post(ROOT + "/admin/patch-variants/" + past + "/hero-changes"), notes(hero, List.of(Map.of("type", "STAT",
                "changeKind", "BUFF", "statKey", "MANA", "oldValue", 1, "newValue", 2, "unit", "POINT"))), 422);
        send(post(ROOT + "/admin/patch-variants/" + past + "/hero-changes"), notes(hero, List.of(stat, stat)), 422);
        send(post(ROOT + "/admin/patch-variants/" + past + "/hero-changes"), notes(hero, List.of(Map.of("type",
                "VISUAL", "changeKind", "OTHER", "mediaRole", "HEAD", "newAssetId",
                assets.get(MediaSemanticType.HERO_HEAD)))), 422);
        var snapshotWithoutTarget = new HashMap<>(notes);
        snapshotWithoutTarget.put("sourceKind", "SNAPSHOT");
        send(post(ROOT + "/admin/patch-variants/" + past + "/hero-changes"), snapshotWithoutTarget, 422);

        UUID pastChange = id(send(post(ROOT + "/admin/patch-variants/" + past + "/hero-changes"), notes, 201));
        send(post(ROOT + "/admin/patch-variants/" + current + "/hero-changes"),
                notes(hero, List.of(Map.of("type", "STAT", "changeKind", "BUFF", "statKey", "HP", "oldValue", 3600,
                        "newValue", 3700, "unit", "POINT"))),
                201);
        mvc.perform(get(ROOT + "/admin/patch-variants/" + past + "/hero-changes")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].sourceKind").value("PATCH_NOTES"))
                .andExpect(jsonPath("$[0].sourceUrl").doesNotExist())
                .andExpect(jsonPath("$[0].toHeroRevisionId").doesNotExist());
        assertThat(jdbc.sql("SELECT count(*) FROM access.audit_event WHERE aggregate_id=? AND "
                + "action='HERO_PATCH_CHANGE_RECORDED' AND revision_id IS NULL").param(hero).query(Long.class)
                .single()).isEqualTo(2L);

        var scoped = send(get(ROOT + "/admin/heroes").param("patchVariantId", past.toString()), null, 200);
        assertThat(scoped.get("totalElements")).isEqualTo(1);
        var change = (Map<String, Object>) ((List<?>) ((Map<String, Object>) ((List<?>) scoped.get("items"))
                .getFirst()).get("gameplayChanges")).getFirst();
        assertThat(change).containsEntry("id", pastChange.toString()).containsEntry("sourceKind", "PATCH_NOTES");
        assertThat(change.get("toHeroRevisionId")).isNull();
        assertThat(send(get(ROOT + "/admin/heroes").param("patchVariantId", past.toString())
                .param("q", "Current patch name"), null, 200).get("totalElements")).isEqualTo(1);
        assertThat(send(get(ROOT + "/admin/heroes").param("seasonId", season.toString()), null, 200)
                .get("totalElements")).isEqualTo(1);

        var exact = send(get(ROOT + "/admin/heroes/" + hero + "/patch-view").param("patchVariantId",
                current.toString()), null, 200);
        assertThat((Map<String, Object>) exact.get("anchor")).containsEntry("direction", "EXACT")
                .containsEntry("revisionId", observed.get("id"));
        assertThat((List<?>) exact.get("appliedChangeSetIds")).isEmpty();
        assertThat(((List<Map<String, Object>>) exact.get("stats")).getFirst()).containsEntry("baseValue", 3700)
                .containsEntry("provenance", "OBSERVED");

        var forward = send(get(ROOT + "/admin/heroes/" + hero + "/patch-view").param("patchVariantId",
                past.toString()), null, 200);
        assertThat((Map<String, Object>) forward.get("anchor")).containsEntry("direction", "FORWARD")
                .containsEntry("revisionId", baselineId.toString());
        assertThat(forward.get("appliedChangeSetIds")).isEqualTo(List.of(pastChange.toString()));
        assertThat(((List<Map<String, Object>>) forward.get("stats")).getFirst()).containsEntry("statKey", "HP")
                .containsEntry("baseValue", 3600).containsEntry("provenance", "DERIVED")
                .containsEntry("changeSetId", pastChange.toString()).containsEntry("patchVariantId", past.toString());
        assertThat(((List<Map<String, Object>>) forward.get("roles")).getFirst()).containsEntry("roleCode", "ASSASSIN")
                .containsEntry("provenance", "CARRIED");
        assertThat(((List<Map<String, Object>>) forward.get("skillFields")).getFirst())
                .containsEntry("skillKey", "skill-1").containsEntry("fieldKey", "cooldown").containsEntry("value", "8")
                .containsEntry("provenance", "DERIVED");

        var selected = send(get(ROOT + "/admin/heroes/" + hero + "/patch-view")
                .param("patchVariantId", past.toString()).param("anchorRevisionId", observed.get("id").toString()),
                null, 200);
        assertThat((Map<String, Object>) selected.get("anchor")).containsEntry("direction", "BACKWARD")
                .containsEntry("revisionId", observed.get("id"));
        assertThat(((List<Map<String, Object>>) selected.get("stats")).getFirst()).containsEntry("baseValue", 3600)
                .containsEntry("provenance", "DERIVED");

        var later = send(post(ROOT + "/admin/heroes"), Map.of("code", "violet", "name", "Violet", "initialLocale",
                "vi-VN", "rulesetId", ruleset, "contextId", current), 201);
        UUID laterHero = uuid(later, "heroId");
        later = complete(laterHero, id(later), later);
        send(post(path(laterHero, id(later)) + "/publish"), Map.of("expectedVersion", later.get("version")), 200);
        UUID nerf = id(send(post(ROOT + "/admin/patch-variants/" + current + "/hero-changes"),
                notes(laterHero, List.of(Map.of("type", "STAT", "changeKind", "NERF", "statKey", "HP", "oldValue",
                        3600, "newValue", 3500, "unit", "POINT"))),
                201));
        var backward = send(get(ROOT + "/admin/heroes/" + laterHero + "/patch-view").param("patchVariantId",
                past.toString()), null, 200);
        assertThat((Map<String, Object>) backward.get("anchor")).containsEntry("direction", "BACKWARD")
                .containsEntry("revisionId", id(later).toString());
        assertThat(backward.get("appliedChangeSetIds")).isEqualTo(List.of(nerf.toString()));
        assertThat(((List<Map<String, Object>>) backward.get("stats")).getFirst()).containsEntry("baseValue", 3600)
                .containsEntry("provenance", "DERIVED");

        var unpublished = send(post(ROOT + "/admin/heroes"), Map.of("code", "airi", "name", "Airi", "initialLocale",
                "vi-VN", "rulesetId", ruleset, "contextId", current), 201);
        var none = send(get(ROOT + "/admin/heroes/" + uuid(unpublished, "heroId") + "/patch-view")
                .param("patchVariantId", past.toString()), null, 200);
        assertThat((Map<String, Object>) none.get("anchor")).containsEntry("direction", "NONE");
        assertThat((List<?>) none.get("stats")).isEmpty();
        send(get(ROOT + "/admin/heroes/" + uuid(unpublished, "heroId") + "/patch-view")
                .param("patchVariantId", past.toString()).param("anchorRevisionId", id(unpublished).toString()), null,
                422);
        send(get(ROOT + "/admin/heroes/" + hero + "/patch-view").param("patchVariantId", past.toString())
                .param("anchorRevisionId", id(later).toString()), null, 422);
        send(get(ROOT + "/admin/heroes/" + hero + "/patch-view").param("patchVariantId", past.toString())
                .param("unknown", "1"), null, 400);

        // A hero is introduced once, and never at a patch after one that already observed it (ADR-016).
        List<Map<String, Object>> release = List.of(Map.of("type", "OTHER", "changeKind", "OTHER", "description",
                "Tướng mới ra mắt"));
        var introduced = new HashMap<>(notes(laterHero, release));
        introduced.put("introducesHero", true);
        UUID introducedChange = id(send(post(ROOT + "/admin/patch-variants/" + past + "/hero-changes"), introduced,
                201));
        assertThat(jdbc.sql("SELECT count(*) FROM hero.hero_patch_change_set WHERE hero_id=? AND introduces_hero")
                .param(laterHero).query(Long.class).single()).isEqualTo(1L);
        send(put(ROOT + "/admin/hero-changes/" + pastChange + "/assessment"),
                Map.of("kind", "RELEASE", "expectedVersion", 0), 422);
        send(put(ROOT + "/admin/hero-changes/" + introducedChange + "/assessment"),
                Map.of("kind", "RELEASE", "expectedVersion", 0), 200);
        UUID next = seasonPatch(season, "notes-next");
        send(post(ROOT + "/admin/patch-variants/" + next + "/hero-changes"), introduced, 422);
        var observedBefore = new HashMap<>(notes(hero, release));
        observedBefore.put("introducesHero", true);
        send(post(ROOT + "/admin/patch-variants/" + next + "/hero-changes"), observedBefore, 422);

        // A change set from patch notes cites the links of its patch, so the patch needs one first.
        var unsourced = notes(hero, List.of(stat));
        send(post(ROOT + "/admin/patch-variants/" + next + "/hero-changes"), unsourced, 422);
        shareSource(next);
        send(post(ROOT + "/admin/patch-variants/" + next + "/hero-changes"), unsourced, 201);
    }

    @Test
    @SuppressWarnings("unchecked")
    void skillTextFollowsTheRecordedNumbersOfOtherPatches() throws Exception {
        seedImportSeason();
        UUID season = id(send(post(ROOT + "/admin/seasons"),
                Map.of("code", "text-season", "displayName", "Text season"), 201));
        UUID before = seasonPatch(season, "text-before");
        UUID observed = notesPatch(season, "text-observed");
        UUID after = notesPatch(season, "text-after");
        release(after, VN, "2026-10-01T00:00:00Z", 201);
        var draft = send(post(ROOT + "/admin/heroes"), Map.of("code", "riktor", "name", "Riktor", "initialLocale",
                "vi-VN", "rulesetId", ruleset, "contextId", observed), 201);
        UUID hero = uuid(draft, "heroId");
        draft = complete(hero, id(draft), draft);
        draft = send(put(path(hero, id(draft)) + "/skills"), Map.of("expectedDraftVersion", number(draft, "version"),
                "skills", List.of(Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0, "iconAssetId",
                        assets.get(MediaSemanticType.HERO_SKILL_ICON), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Chiêu 1", "description",
                                "Gây 120 <color=#C6633E>(+25%Công vật lý)</color> sát thương.")),
                        "effects", List.of()))),
                200);
        UUID revision = id(send(post(path(hero, id(draft)) + "/publish"),
                Map.of("expectedVersion", draft.get("version")), 200));
        send(post(ROOT + "/admin/patch-variants/" + observed + "/hero-changes"), notes(hero, List.of(Map.of("type",
                "SKILL", "changeKind", "BUFF", "skillKey", "skill-1", "fieldKey", "physicalDamage", "oldValue",
                "100 + 0.2*physicalAttack", "newValue", "120 + 0.25*physicalAttack"))), 201);
        send(post(ROOT + "/admin/patch-variants/" + after + "/hero-changes"), notes(hero, List.of(Map.of("type",
                "SKILL", "changeKind", "BUFF", "skillKey", "skill-1", "fieldKey", "physicalDamage", "oldValue",
                "120 + 0.25*physicalAttack", "newValue", "150 + 0.25*physicalAttack"),
                Map.of("type", "MECHANIC",
                        "changeKind", "ADJUSTMENT", "mechanicKey", "Chiêu 1", "description",
                        "Thêm hiệu ứng làm chậm."))),
                201);

        // Readers of an earlier patch see the numbers taken back, and readers of a later one learn the text lags.
        var earlier = send(get(ROOT + "/heroes/" + hero).param("patchVariantId", before.toString()), null, 200);
        assertThat(earlier).containsEntry("derivedSkillText", Map.of("applied", 1, "unapplied", 0, "mechanics", 0))
                .doesNotContainKey("skillTextBehind");
        assertThat(description(earlier)).isEqualTo("Gây 100 <color=#C6633E>(+20%Công vật lý)</color> sát thương.");
        var lagging = send(get(ROOT + "/heroes/" + hero), null, 200);
        assertThat(lagging).containsEntry("skillTextBehind",
                Map.of("patchVariantId", after.toString(), "patchCode", "text-after"))
                .doesNotContainKey("derivedSkillText");
        assertThat(description(lagging)).isEqualTo("Gây 120 <color=#C6633E>(+25%Công vật lý)</color> sát thương.");
        assertThat(send(get(ROOT + "/heroes/" + hero).param("patchVariantId", observed.toString()), null, 200))
                .doesNotContainKeys("skillTextBehind", "derivedSkillText");

        String text = ROOT + "/admin/heroes/" + hero + "/revisions/" + revision + "/skill-text";
        mvc.perform(get(text)).andExpect(status().isUnauthorized());
        var preview = send(get(text), null, 200);
        assertThat(preview).containsEntry("revisionId", revision.toString())
                .containsEntry("patchVariantId", observed.toString()).containsEntry("patchCode", "text-observed")
                .containsEntry("newest", true);
        var patch = ((List<Map<String, Object>>) preview.get("patches")).getFirst();
        assertThat((List<?>) preview.get("patches")).hasSize(1);
        assertThat(patch).containsEntry("patchVariantId", after.toString()).containsEntry("patchCode", "text-after");
        assertThat(((List<Map<String, Object>>) patch.get("lines")).getFirst())
                .containsEntry("skillKey", "skill-1").containsEntry("fieldKey", "physicalDamage")
                .containsEntry("status", "APPLIED").containsEntry("places", List.of("DESCRIPTION"))
                .containsEntry("locales", List.of("vi-VN"));
        assertThat(((List<Map<String, Object>>) patch.get("mechanics")).getFirst())
                .containsEntry("mechanicKey", "Chiêu 1").containsEntry("description", "Thêm hiệu ứng làm chậm.");
        send(get(text).param("unknown", "1"), null, 400);

        mvc.perform(post(text + "/draft").with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("patchVariantId", after))))
                .andExpect(status().isForbidden());
        send(post(text + "/draft"), Map.of("patchVariantId", observed), 422);
        send(post(text + "/draft"), Map.of("patchVariantId", before), 422);
        send(post(text + "/draft"), Map.of(), 400);
        var made = send(post(text + "/draft"), Map.of("patchVariantId", after), 201);
        var fork = (Map<String, Object>) made.get("revision");
        assertThat(fork).containsEntry("cause", "GAME_PATCH").containsEntry("state", "DRAFT")
                .containsEntry("effectiveFromPatchVariantId", after.toString())
                .containsEntry("sourceRevisionId", revision.toString());
        assertThat(made.get("patches")).isEqualTo(preview.get("patches"));
        var read = send(get(path(hero, id(fork))), null, 200);
        var skills = (Map<String, Object>) ((Map<String, Object>) read.get("content")).get("skills");
        var skill = ((List<Map<String, Object>>) skills.get("skills")).getFirst();
        assertThat(((List<Map<String, Object>>) skill.get("translations")).getFirst())
                .containsEntry("description", "Gây 150 <color=#C6633E>(+25%Công vật lý)</color> sát thương.");
        send(post(text + "/draft"), Map.of("patchVariantId", after), 409);

        // Once the draft is published, the older revision is no longer the one to bring forward.
        send(post(path(hero, id(fork)) + "/publish"), Map.of("expectedVersion", fork.get("version")), 200);
        assertThat(send(get(text), null, 200)).containsEntry("newest", false);
        send(post(text + "/draft"), Map.of("patchVariantId", after), 422);
        assertThat(send(get(ROOT + "/heroes/" + hero), null, 200)).doesNotContainKey("skillTextBehind");
    }

    @SuppressWarnings("unchecked")
    private static String description(Map<String, Object> detail) {
        var skills = (Map<String, Object>) ((Map<String, Object>) detail.get("content")).get("skills");
        var skill = ((List<Map<String, Object>>) skills.get("skills")).getFirst();
        return skill.get("description").toString();
    }

    @Test
    void editorsSetTheOrderInWhichAPatchListsItsHeroes() throws Exception {
        // The first hero seeds the import season, which only happens while no season exists yet.
        var nakroth = create();
        UUID season = id(send(post(ROOT + "/admin/seasons"),
                Map.of("code", "order-season", "displayName", "Order season"), 201));
        UUID listed = notesPatch(season, "order-listed");
        UUID elsewhere = notesPatch(season, "order-elsewhere");
        UUID nakrothId = uuid(nakroth, "heroId");
        nakroth = complete(nakrothId, id(nakroth), nakroth);
        send(post(path(nakrothId, id(nakroth)) + "/publish"), Map.of("expectedVersion", nakroth.get("version")), 200);
        UUID violet = publishedHero("violet", listed);
        UUID airi = publishedHero("airi", listed);
        List<Map<String, Object>> line = List.of(Map.of("type", "OTHER", "changeKind", "OTHER", "description",
                "Điều chỉnh theo ghi chú"));
        String changes = ROOT + "/admin/patch-variants/" + listed + "/hero-changes";
        clock.set(Instant.parse("2026-10-15T01:00:00Z"));
        UUID nakrothChange = id(send(post(changes), notes(nakrothId, line), 201));
        clock.set(Instant.parse("2026-10-15T02:00:00Z"));
        UUID violetChange = id(send(post(changes), notes(violet, line), 201));
        assertThat(heroChanges(listed)).extracting(change -> change.get("id"))
                .containsExactly(violetChange.toString(), nakrothChange.toString());

        String order = changes + "/order";
        send(put(order), Map.of("changeSetIds", List.of(nakrothChange, violetChange)), 204);
        send(put(order), Map.of("changeSetIds", List.of(nakrothChange, violetChange)), 204);
        assertThat(heroChanges(listed)).extracting(change -> change.get("id"))
                .containsExactly(nakrothChange.toString(), violetChange.toString());
        assertThat(jdbc.sql("SELECT count(*) FROM access.audit_event WHERE aggregate_id=? AND "
                + "action='HERO_PATCH_CHANGES_REORDERED'").param(listed).query(Long.class).single()).isEqualTo(1L);

        // A change set recorded after the order was set comes first until the next reorder.
        clock.set(Instant.parse("2026-10-15T03:00:00Z"));
        UUID airiChange = id(send(post(changes), notes(airi, line), 201));
        assertThat(heroChanges(listed)).extracting(change -> change.get("id"))
                .containsExactly(airiChange.toString(), nakrothChange.toString(), violetChange.toString());

        // The list names every change set of the variant once, and only those.
        send(put(order), Map.of("changeSetIds", List.of(nakrothChange, violetChange)), 409);
        send(put(order), Map.of("changeSetIds", List.of(nakrothChange, violetChange, airiChange, violetChange)), 422);
        UUID foreign = id(send(post(ROOT + "/admin/patch-variants/" + elsewhere + "/hero-changes"),
                notes(nakrothId, line), 201));
        send(put(order), Map.of("changeSetIds", List.of(nakrothChange, violetChange, foreign)), 409);
        send(put(ROOT + "/admin/patch-variants/" + UUID.randomUUID() + "/hero-changes/order"),
                Map.of("changeSetIds", List.of()), 404);
        mvc.perform(put(order).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("changeSetIds", List.of(violetChange, nakrothChange,
                        airiChange)))))
                .andExpect(status().isForbidden());
        assertThat(heroChanges(listed)).extracting(change -> change.get("id"))
                .containsExactly(airiChange.toString(), nakrothChange.toString(), violetChange.toString());
    }

    @Test
    @SuppressWarnings("unchecked")
    void editorsRewriteARecordedChangeSetInPlace() throws Exception {
        // The hero seeds the import season, which only happens while no season exists yet.
        var draft = create();
        UUID season = id(send(post(ROOT + "/admin/seasons"),
                Map.of("code", "edit-season", "displayName", "Edit season"), 201));
        UUID listed = notesPatch(season, "edit-listed");
        UUID hero = uuid(draft, "heroId");
        draft = complete(hero, id(draft), draft);
        send(post(path(hero, id(draft)) + "/publish"), Map.of("expectedVersion", draft.get("version")), 200);
        Map<String, Object> mechanic = Map.of("type", "MECHANIC", "changeKind", "ADJUSTMENT", "mechanicKey",
                "fixture", "description", "Synthetic adjustment");
        UUID changeSet = id(send(post(ROOT + "/admin/patch-variants/" + listed + "/hero-changes"),
                notes(hero, List.of(Map.of("type", "STAT", "changeKind", "BUFF", "statKey", "HP", "oldValue", 3500,
                        "newValue", 3600, "unit", "POINT"), mechanic)),
                201));
        String mechanicId = changeOfType(heroChanges(listed).getFirst(), "HERO_MECHANIC_CHANGE").get("id").toString();
        send(post(ROOT + "/admin/hero-changes/" + changeSet + "/mechanics/" + mechanicId + "/previous"),
                Map.of("description", "Earlier behaviour", "sourceUrl", "https://example.org/old"), 201);
        send(put(ROOT + "/admin/hero-changes/" + changeSet + "/assessment"),
                Map.of("kind", "BUFF", "expectedVersion", 0), 200);

        String edit = ROOT + "/admin/hero-changes/" + changeSet;
        send(put(edit), Map.of("summaryTranslations", List.of(Map.of("locale", "vi-VN", "summary",
                "Sửa lại theo ghi chú")),
                "changes", List.of(Map.of("type", "STAT", "changeKind", "BUFF", "statKey", "HP", "oldValue", 3500,
                        "newValue", 3700, "unit", "POINT"),
                        Map.of("type", "MECHANIC", "changeKind", "REWORK", "mechanicKey", "fixture", "description",
                                "Reworked again"),
                        Map.of("type", "OTHER", "changeKind", "OTHER", "description", "Added later"))),
                204);

        var rewritten = heroChanges(listed).getFirst();
        assertThat(rewritten).containsEntry("id", changeSet.toString()).doesNotContainKey("sourceUrl")
                .containsEntry("summary", "Sửa lại theo ghi chú").containsEntry("overallKind", "BUFF");
        assertThat((List<Map<String, Object>>) rewritten.get("changes")).extracting(line -> line.get("type"))
                .containsExactly("HERO_STAT_CHANGE", "HERO_MECHANIC_CHANGE", "HERO_OTHER_CHANGE");
        assertThat(((Number) changeOfType(rewritten, "HERO_STAT_CHANGE").get("newValue")).intValue()).isEqualTo(3700);
        var moved = changeOfType(rewritten, "HERO_MECHANIC_CHANGE");
        assertThat(moved).containsEntry("description", "Reworked again");
        assertThat((Map<String, Object>) moved.get("previous")).containsEntry("description", "Earlier behaviour");
        assertThat(jdbc.sql("SELECT count(*) FROM access.audit_event WHERE aggregate_id=? AND "
                + "action='HERO_PATCH_CHANGE_EDITED'").param(hero).query(Long.class).single()).isEqualTo(1L);

        // A rewrite follows the rules of recording; outside it the history still refuses changes.
        send(put(edit), Map.of("summaryTranslations", List.of(Map.of("locale", "vi-VN", "summary", "Sai chỉ số")),
                "changes", List.of(Map.of("type", "STAT", "changeKind", "BUFF", "statKey", "MANA", "oldValue", 1,
                        "newValue", 2, "unit", "POINT"))),
                422);
        send(put(edit), Map.of("sourceUrl", "https://example.org/own-link",
                "summaryTranslations", List.of(Map.of("locale", "vi-VN", "summary", "Link riêng")),
                "changes", List.of(Map.of("type", "OTHER", "changeKind", "OTHER", "description", "x"))), 400);
        assertThat(heroChanges(listed).getFirst()).containsEntry("summary", "Sửa lại theo ghi chú");
        send(put(ROOT + "/admin/hero-changes/" + UUID.randomUUID()), Map.of(
                "summaryTranslations", List.of(Map.of("locale", "vi-VN", "summary", "x")),
                "changes", List.of(Map.of("type", "OTHER", "changeKind", "OTHER", "description", "x"))), 404);
        mvc.perform(put(edit).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of(
                        "summaryTranslations", List.of(Map.of("locale", "vi-VN", "summary", "x")),
                        "changes", List.of(Map.of("type", "OTHER", "changeKind", "OTHER", "description", "x"))))))
                .andExpect(status().isForbidden());
        assertThatThrownBy(() -> jdbc.sql("UPDATE hero.hero_patch_change_set SET introduces_hero = false "
                + "WHERE id = ?").param(changeSet).update()).hasMessageContaining("append only");
    }

    private UUID publishedHero(String code, UUID context) throws Exception {
        var draft = send(post(ROOT + "/admin/heroes"), Map.of("code", code, "name", code, "initialLocale", "vi-VN",
                "rulesetId", ruleset, "contextId", context), 201);
        UUID hero = uuid(draft, "heroId");
        draft = complete(hero, id(draft), draft);
        send(post(path(hero, id(draft)) + "/publish"), Map.of("expectedVersion", draft.get("version")), 200);
        return hero;
    }

    @Test
    void anExistingPatchJoinsASeasonThatFitsItsOrderAndReleaseDates() throws Exception {
        UUID earlier = id(send(post(ROOT + "/admin/seasons"), Map.of("code", "joined-a", "displayName", "A"), 201));
        UUID later = id(send(post(ROOT + "/admin/seasons"), Map.of("code", "joined-b", "displayName", "B"), 201));
        send(post(ROOT + "/admin/seasons/" + earlier + "/schedules"), Map.of("regionId", VN,
                "startsAt", "2026-02-01T00:00:00Z", "endsAt", "2026-03-01T00:00:00Z"), 201);
        send(post(ROOT + "/admin/seasons/" + later + "/schedules"), Map.of("regionId", VN,
                "startsAt", "2026-03-01T00:00:00Z"), 201);
        UUID first = unseasonedPatch("joined-first", 10);
        UUID second = unseasonedPatch("joined-second", 11);
        UUID third = unseasonedPatch("joined-third", 12);
        UUID release = id(send(post(ROOT + "/admin/patch-variants/" + first + "/releases"),
                Map.of("regionId", VN, "effectiveOn", "2026-02-10"), 201));

        send(put(ROOT + "/admin/patch-variants/" + first + "/season"), Map.of("seasonId", later), 422);
        send(put(ROOT + "/admin/patch-variants/" + first + "/season"), Map.of("seasonId", earlier), 204);
        send(put(ROOT + "/admin/patch-variants/" + first + "/season"), Map.of("seasonId", earlier), 204);
        send(put(ROOT + "/admin/patch-variants/" + first + "/season"), Map.of("seasonId", later), 409);
        send(put(ROOT + "/admin/patch-variants/" + second + "/season"), Map.of("seasonId", later), 204);
        send(put(ROOT + "/admin/patch-variants/" + third + "/season"), Map.of("seasonId", earlier), 422);

        assertThat(variantSeason(first)).isEqualTo(earlier);
        assertThat(variantSeason(second)).isEqualTo(later);
        assertThat(variantSeason(third)).isNull();
        assertThat(jdbc.sql("SELECT season_id FROM patch.patch_release WHERE id=?").param(release)
                .query(UUID.class).single()).isEqualTo(earlier);
        assertThat(jdbc.sql("SELECT count(*) FROM access.audit_event WHERE aggregate_id IN (?,?,?) AND "
                + "action='PATCH_VARIANT_SEASON_ASSIGNED'").params(first, second, third).query(Long.class).single())
                .isEqualTo(2L);
    }

    private UUID unseasonedPatch(String code, long ordinal) throws Exception {
        UUID created = id(send(post(ROOT + "/admin/patches"), Map.of("code", code, "translations",
                List.of(Map.of("locale", "vi-VN", "title", code, "summary", ""))), 201));
        UUID variantId = id(send(post(ROOT + "/admin/patches/" + created + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", code, "rulesetOrdinal", ordinal), 201));
        send(post(ROOT + "/admin/patch-variants/" + variantId + "/publish"), null, 204);
        return variantId;
    }

    private UUID variantSeason(UUID variantId) {
        return jdbc.sql("SELECT season_id FROM patch.patch_variant WHERE id=?").param(variantId)
                .query((row, number) -> row.getObject(1, UUID.class)).list().getFirst();
    }

    @Test
    void aPatchOnTheTestServerShowsItsRecordedChangesUntilTheMarketReachesIt() throws Exception {
        var baseline = create();
        UUID hero = uuid(baseline, "heroId"), baselineId = id(baseline);
        baseline = complete(hero, baselineId, baseline);
        send(post(path(hero, baselineId) + "/publish"), Map.of("expectedVersion", baseline.get("version")), 200);
        UUID next = id(send(post(ROOT + "/admin/patches"), Map.of("code", "next-test", "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Next", "summary", "Coming"))), 201));
        UUID nextVariant = id(send(post(ROOT + "/admin/patches/" + next + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "NEXT", "rulesetOrdinal", 2), 201));
        shareSource(nextVariant);
        send(post(ROOT + "/admin/patch-variants/" + nextVariant + "/hero-changes"),
                notes(hero, List.of(Map.of("type", "STAT", "changeKind", "BUFF", "statKey", "HP", "oldValue", 3500,
                        "newValue", 3600, "unit", "POINT"))),
                201);
        String testServer = ROOT + "/admin/patch-variants/" + nextVariant + "/test-server";
        String list = ROOT + "/patches/test-server";
        String changes = list + "/" + nextVariant + "/changes";
        assertThat(read(list).path("items").isEmpty()).isTrue();
        mvc.perform(get(changes)).andExpect(status().isNotFound());

        // Showing a patch on the Wiki publishes what was recorded for it.
        mvc.perform(put(testServer).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"),
                new SimpleGrantedAuthority("patch:write"))).contentType(MediaType.APPLICATION_JSON)
                .content("{\"openedOn\":\"2026-10-14\"}")).andExpect(status().isForbidden());
        send(put(testServer), Map.of("openedOn", "2026-10-16"), 204);
        assertThat(read(list).path("items").isEmpty()).as("the day has not come in Vietnam").isTrue();
        send(put(testServer), Map.of("openedOn", "2026-10-14"), 204);
        send(put(testServer), Map.of("openedOn", "2026-10-14"), 204);

        var listed = read(list);
        assertThat(listed.path("totalElements").asLong()).isEqualTo(1);
        var item = listed.path("items").get(0);
        assertThat(item.path("variantId").asString()).isEqualTo(nextVariant.toString());
        assertThat(item.path("title").asString()).isEqualTo("Next");
        assertThat(item.path("testOpenedOn").asString()).isEqualTo("2026-10-14");
        assertThat(item.path("sources").get(0).path("url").asString()).isEqualTo("https://example.org/official");
        var page = read(changes);
        assertThat(page.path("patch").path("code").asString()).isEqualTo("next-test");
        assertThat(page.path("items").get(0).path("heroId").asString()).isEqualTo(hero.toString());
        assertThat(page.path("items").get(0).path("changes").get(0).path("newValue").asInt()).isEqualTo(3600);
        mvc.perform(get(list + "/" + variant + "/changes")).andExpect(status().isNotFound());
        mvc.perform(get(changes + "?patchVariantId=" + nextVariant)).andExpect(status().isBadRequest());
        // The hero's own history and the patch list keep only what came out in the market.
        assertThat(read(ROOT + "/heroes/" + hero + "/changes").path("items").isEmpty()).isTrue();
        mvc.perform(get(ROOT + "/patches/" + next)).andExpect(status().isNotFound());
        var overview = send(get(ROOT + "/admin/publication-overview"), null, 200);
        assertThat(((List<Map<String, Object>>) overview.get("variants")).stream()
                .filter(row -> nextVariant.toString().equals(row.get("id"))).findFirst().orElseThrow())
                .containsEntry("testOpenedOn", "2026-10-14");

        send(post(ROOT + "/admin/patch-variants/" + nextVariant + "/publish"), null, 204);
        release(nextVariant, VN, "2026-10-20T00:00:00Z", 201);
        assertThat(read(list).path("items").get(0).path("effectiveAt").asString())
                .isEqualTo("2026-10-20T00:00:00Z");
        clock.set(Instant.parse("2026-10-20T00:00:01Z"));
        assertThat(read(list).path("items").isEmpty()).as("out in Vietnam").isTrue();
        mvc.perform(get(changes)).andExpect(status().isNotFound());
        assertThat(read(ROOT + "/patches/" + next).path("testOpenedOn").asString()).isEqualTo("2026-10-14");
        assertThat(read(ROOT + "/heroes/" + hero + "/changes").path("items").size()).isEqualTo(1);

        var cleared = new HashMap<String, Object>();
        cleared.put("openedOn", null);
        send(put(testServer), cleared, 204);
        assertThat(read(ROOT + "/patches/" + next).path("testOpenedOn").isNull()).isTrue();
        assertThat(jdbc.sql("SELECT action FROM access.audit_event WHERE aggregate_id=? AND action LIKE "
                + "'PATCH_VARIANT_TEST_SERVER%' ORDER BY occurred_at,action").param(nextVariant).query(String.class)
                .list()).containsExactly("PATCH_VARIANT_TEST_SERVER_SET", "PATCH_VARIANT_TEST_SERVER_SET",
                        "PATCH_VARIANT_TEST_SERVER_CLEARED");
    }

    @Test
    void aHeroTheTestServerIntroducesCarriesTheUsablePicturesOfItsDraft() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId");
        complete(hero, id(draft), draft);
        UUID head = assets.get(MediaSemanticType.HERO_HEAD);
        UUID splash = assets.get(MediaSemanticType.HERO_SPLASH);
        var blocked = new MediaAssetReference(splash, MediaSemanticType.HERO_SPLASH, MediaAssetState.BLOCKED,
                media.find(splash).orElseThrow().currentVersion());
        var found = Map.of(head, media.find(head).orElseThrow(), splash, blocked);
        when(media.findAll(any())).thenReturn(found);
        UUID next = id(send(post(ROOT + "/admin/patches"), Map.of("code", "next-hero", "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Next", "summary", "Coming"))), 201));
        UUID nextVariant = id(send(post(ROOT + "/admin/patches/" + next + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "NEXT", "rulesetOrdinal", 2), 201));
        shareSource(nextVariant);
        var introduced = new HashMap<>(notes(hero, List.of(Map.of("type", "OTHER", "changeKind", "OTHER",
                "description", "Tướng mới"))));
        introduced.put("introducesHero", true);
        send(post(ROOT + "/admin/patch-variants/" + nextVariant + "/hero-changes"), introduced, 201);
        send(put(ROOT + "/admin/patch-variants/" + nextVariant + "/test-server"), Map.of("openedOn", "2026-10-14"),
                204);

        var entry = read(ROOT + "/patches/test-server/" + nextVariant + "/changes").path("items").get(0);

        assertThat(entry.path("introducesHero").asBoolean()).isTrue();
        assertThat(entry.path("media").propertyNames()).containsExactly("HEAD");
        assertThat(entry.path("media").path("HEAD").path("currentVersion").path("url").asString())
                .isEqualTo("/media/" + head + "/v1.webp");
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(status().isNotFound());
    }

    @Test
    void aPatchOnTheTestServerIsReadOnlyByAskingForItAndItsNotesKeepTheirOwnAddress() throws Exception {
        UUID next = id(send(post(ROOT + "/admin/patches"), Map.of("code", "next-scope", "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Next", "summary", "Coming"))), 201));
        UUID nextVariant = id(send(post(ROOT + "/admin/patches/" + next + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "NEXT", "rulesetOrdinal", 2), 201));
        send(post(ROOT + "/admin/patch-variants/" + nextVariant + "/publish"), null, 204);
        var draft = create();
        UUID hero = uuid(draft, "heroId");
        draft = complete(hero, id(draft), draft);
        jdbc.sql("UPDATE hero.hero_revision SET effective_from_patch_variant_id=? WHERE id=?")
                .params(nextVariant, id(draft)).update();
        send(post(path(hero, id(draft)) + "/publish"), Map.of("expectedVersion", draft.get("version")), 200);
        String detail = ROOT + "/heroes/" + hero, scope = "?patchVariantId=" + nextVariant;
        mvc.perform(get(detail + scope)).andExpect(status().isNotFound());

        send(put(ROOT + "/admin/patch-variants/" + nextVariant + "/test-server"), Map.of("openedOn", "2026-10-14"),
                204);

        assertThat(read(detail + scope).path("context").path("patch").path("code").asString())
                .isEqualTo("next-scope");
        assertThat(read(ROOT + "/heroes" + scope).path("page").path("items").size()).isEqualTo(1);
        mvc.perform(get(detail)).andExpect(status().isNotFound());
        assertThat(read(ROOT + "/heroes").path("page").path("items").isEmpty()).isTrue();
        mvc.perform(get(ROOT + "/patches/" + next + "/changes" + scope + "&domain=HERO"))
                .andExpect(status().isNotFound());
    }

    @Test
    void anOfficialPatchAfterATestBuildOfItsSeasonDoesNotTakeTheValuesOfTheBuild() throws Exception {
        var baseline = create();
        UUID hero = uuid(baseline, "heroId"), played = uuid(baseline, "id");
        baseline = complete(hero, played, baseline);
        send(post(path(hero, played) + "/publish"), Map.of("expectedVersion", number(baseline, "version")), 200);
        UUID build = seasonPatch(seasonId(), "test-build");
        send(put(ROOT + "/admin/patch-variants/" + build + "/test-server"), Map.of("openedOn", "2026-10-14"), 204);
        UUID tried = heroRevision(hero, played, build, 3600);
        UUID hotfix = seasonPatch(seasonId(), "hotfix");
        String detail = ROOT + "/heroes/" + hero, onBuild = "?patchVariantId=" + build;

        send(post(ROOT + "/admin/heroes/" + hero + "/drafts"), Map.of("rulesetId", ruleset, "sourceRevisionId", tried,
                "cause", "GAME_PATCH", "effectiveFromPatchVariantId", hotfix), 422);
        release(hotfix, VN, "2026-10-16T00:00:00Z", 201);
        clock.set(Instant.parse("2026-10-16T00:00:01Z"));

        var official = read(detail);
        assertThat(official.path("context").path("patch").path("code").asString()).isEqualTo("hotfix");
        assertThat(official.path("revisionId").asString()).isEqualTo(played.toString());
        assertThat(read(detail + onBuild).path("revisionId").asString()).isEqualTo(tried.toString());
        assertThat(read(ROOT + "/patches/test-server").path("items").get(0).path("variantId").asString())
                .isEqualTo(build.toString());
        assertThat(read(ROOT + "/catalog-context").toString()).contains(hotfix.toString())
                .doesNotContain(build.toString());

        release(build, VN, "2026-10-20T00:00:00Z", 201);
        clock.set(Instant.parse("2026-10-20T00:00:01Z"));
        assertThat(read(detail).path("context").path("patch").path("code").asString()).isEqualTo("test-build");
        assertThat(read(detail).path("revisionId").asString()).isEqualTo(tried.toString());
        assertThat(read(ROOT + "/patches/test-server").path("items").isEmpty()).isTrue();
        assertThat(read(ROOT + "/heroes/" + hero + "?patchVariantId=" + hotfix).path("revisionId").asString())
                .isEqualTo(played.toString());
    }

    @Test
    void aCorrectionOfTheVersionInPlayReachesTheVersionOfATestBuild() throws Exception {
        var baseline = create();
        UUID hero = uuid(baseline, "heroId"), played = uuid(baseline, "id");
        baseline = complete(hero, played, baseline);
        send(post(path(hero, played) + "/publish"), Map.of("expectedVersion", number(baseline, "version")), 200);
        UUID build = seasonPatch(seasonId(), "test-build");
        send(put(ROOT + "/admin/patch-variants/" + build + "/test-server"), Map.of("openedOn", "2026-10-14"), 204);
        UUID tried = heroRevision(hero, played, build, 3600);
        String detail = ROOT + "/heroes/" + hero, onBuild = "?patchVariantId=" + build;

        UUID renamed = skillName(hero, played, "Chiêu một");

        assertThat(read(detail).path("revisionId").asString()).isEqualTo(renamed.toString());
        assertThat(hp(read(detail))).isEqualTo(3500);
        var onTest = read(detail + onBuild);
        UUID brought = UUID.fromString(onTest.path("revisionId").asString());
        assertThat(brought).isNotIn(tried, renamed);
        assertThat(hp(onTest)).isEqualTo(3600);
        assertThat(onTest.path("content").path("skills").path("skills").get(0).path("name").asString())
                .isEqualTo("Chiêu một");

        // A hotfix of the value the build changed leaves the build's own value, and nothing new to publish for it.
        UUID hotfix = seasonPatch(seasonId(), "hotfix");
        UUID fixed = heroRevision(hero, renamed, hotfix, 3550);
        assertThat(read(detail + onBuild).path("revisionId").asString()).isEqualTo(brought.toString());

        // The version of a patch that is not the one in play any more is nobody's to pass on.
        skillName(hero, renamed, "Tên cũ");
        assertThat(read(detail + onBuild).path("revisionId").asString()).isEqualTo(brought.toString());

        release(hotfix, VN, "2026-10-16T00:00:00Z", 201);
        release(build, VN, "2026-10-20T00:00:00Z", 201);
        clock.set(Instant.parse("2026-10-20T00:00:01Z"));
        assertThat(read(detail).path("revisionId").asString()).isEqualTo(brought.toString());
        assertThat(read(ROOT + "/heroes/" + hero + "?patchVariantId=" + hotfix).path("revisionId").asString())
                .isEqualTo(fixed.toString());
    }

    @Test
    void aHotfixDuringATestIsWrittenIntoTheSkillTextOfTheVersionInPlay() throws Exception {
        var baseline = create();
        UUID hero = uuid(baseline, "heroId"), played = uuid(baseline, "id");
        baseline = complete(hero, played, baseline);
        send(post(path(hero, played) + "/publish"), Map.of("expectedVersion", number(baseline, "version")), 200);
        UUID build = notesPatch(seasonId(), "test-build"), next = notesPatch(seasonId(), "test-next");
        for (UUID test : List.of(build, next)) {
            send(put(ROOT + "/admin/patch-variants/" + test + "/test-server"), Map.of("openedOn", "2026-10-14"), 204);
            mechanic(hero, test);
        }
        UUID tried = heroRevision(hero, played, build, 3600);
        String text = ROOT + "/admin/heroes/" + hero + "/revisions/";

        // The version of the build takes over from the build on, so nothing is left for the one in play.
        var inPlay = read(text + played + "/skill-text");
        assertThat(inPlay.path("newest").asBoolean()).isTrue();
        assertThat(inPlay.path("patches").isEmpty()).isTrue();
        assertThat(read(text + tried + "/skill-text").path("patches").get(0).path("patchCode").asString())
                .isEqualTo("test-next");
        send(post(text + played + "/skill-text/draft"), Map.of("patchVariantId", build), 422);

        UUID hotfix = notesPatch(seasonId(), "hotfix");
        mechanic(hero, hotfix);
        release(hotfix, VN, "2026-10-16T00:00:00Z", 201);
        clock.set(Instant.parse("2026-10-16T00:00:01Z"));

        inPlay = read(text + played + "/skill-text");
        assertThat(inPlay.path("newest").asBoolean()).isTrue();
        assertThat(inPlay.path("patches").size()).isEqualTo(1);
        assertThat(inPlay.path("patches").get(0).path("patchCode").asString()).isEqualTo("hotfix");
        send(post(text + played + "/skill-text/draft"), Map.of("patchVariantId", next), 422);
        send(post(text + played + "/skill-text/draft"), Map.of("patchVariantId", hotfix), 201);
    }

    private void mechanic(UUID hero, UUID patch) throws Exception {
        send(post(ROOT + "/admin/patch-variants/" + patch + "/hero-changes"), notes(hero, List.of(Map.of("type",
                "MECHANIC", "changeKind", "ADJUSTMENT", "mechanicKey", "Chiêu 1", "description", "Thêm làm chậm."))),
                201);
    }

    @Test
    void anOfficialPatchOfTheSameSeasonComesOutAheadOfAScheduledTestBuild() throws Exception {
        seedImportSeason();
        UUID build = seasonPatch(seasonId(), "test-build");
        send(put(ROOT + "/admin/patch-variants/" + build + "/test-server"), Map.of("openedOn", "2026-10-14"), 204);
        release(build, VN, "2026-10-20T00:00:00Z", 201);
        UUID hotfix = seasonPatch(seasonId(), "hotfix");

        release(hotfix, VN, "2026-10-16T00:00:00Z", 201);

        assertThat(ordinal(hotfix)).isLessThan(ordinal(build));
        assertThat(ordinal(variant)).isLessThan(ordinal(hotfix));
        assertThat(contexts.rulesetVariants(ruleset)).hasSizeGreaterThanOrEqualTo(3)
                .allSatisfy(patch -> assertThat(patch).isEqualTo(contexts.variant(patch.id())));
    }

    @Test
    void theTestDayOfABuildStaysOnceALaterPatchIsOut() throws Exception {
        seedImportSeason();
        UUID build = seasonPatch(seasonId(), "test-build");
        String testServer = ROOT + "/admin/patch-variants/" + build + "/test-server";
        var cleared = new HashMap<String, Object>();
        cleared.put("openedOn", null);
        send(put(testServer), Map.of("openedOn", "2026-10-14"), 204);
        send(put(testServer), cleared, 204);
        send(put(testServer), Map.of("openedOn", "2026-10-14"), 204);
        release(seasonPatch(seasonId(), "hotfix"), VN, "2026-10-16T00:00:00Z", 201);
        clock.set(Instant.parse("2026-10-16T00:00:01Z"));

        jdbc.sql("UPDATE patch.patch_variant SET ruleset_ordinal=90 WHERE variant_code='hotfix'").update();
        assertThat(send(put(testServer), cleared, 422)).containsEntry("code", "PATCH_TEST_DAY_IN_USE");
        send(put(testServer), Map.of("openedOn", "2026-10-13"), 204);
    }

    /** The hero's revision for {@code patchVariant}, forked from {@code source} with another HP, published. */
    private UUID heroRevision(UUID hero, UUID source, UUID patchVariant, int hp) throws Exception {
        var fork = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"), Map.of("rulesetId", ruleset,
                "sourceRevisionId", source, "cause", "GAME_PATCH", "effectiveFromPatchVariantId", patchVariant), 201);
        UUID id = uuid(fork, "id");
        fork = send(put(path(hero, id) + "/combat-stats"), Map.of("expectedDraftVersion", number(fork, "version"),
                "values", List.of(Map.of("statKey", "HP", "baseValue", hp, "unit", "POINT"))), 200);
        send(post(path(hero, id) + "/publish"), Map.of("expectedVersion", number(fork, "version")), 200);
        return id;
    }

    private static int hp(JsonNode detail) {
        return detail.path("content").path("combatStats").path("values").get(0).path("baseValue").asInt();
    }

    /** A correction of {@code source} that gives its skill another name, published. */
    private UUID skillName(UUID hero, UUID source, String name) throws Exception {
        var fork = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"), Map.of("rulesetId", ruleset,
                "sourceRevisionId", source, "cause", "CONTENT_CORRECTION"), 201);
        UUID id = uuid(fork, "id");
        fork = send(put(path(hero, id) + "/skills"), Map.of("expectedDraftVersion", number(fork, "version"), "skills",
                List.of(Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0, "iconAssetId",
                        assets.get(MediaSemanticType.HERO_SKILL_ICON), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", name, "description", "Mô tả đã kiểm chứng")),
                        "effects", List.of()))),
                200);
        send(post(path(hero, id) + "/publish"), Map.of("expectedVersion", number(fork, "version")), 200);
        return id;
    }

    private long ordinal(UUID patchVariant) {
        return jdbc.sql("SELECT ruleset_ordinal FROM patch.patch_variant WHERE id=?").param(patchVariant)
                .query(Long.class).single();
    }

    private Map<String, Object> notes(UUID hero, List<Map<String, Object>> changes) {
        return Map.of("heroId", hero, "sourceKind", "PATCH_NOTES",
                "summaryTranslations", List.of(Map.of("locale", "vi-VN", "summary", "Theo ghi chú cập nhật")),
                "changes", changes);
    }

    private UUID seasonPatch(UUID season, String code) throws Exception {
        UUID variant = id(send(post(ROOT + "/admin/season-patches"), Map.of("seasonId", season, "rulesetId", ruleset,
                "patch", Map.of("code", code, "translations",
                        List.of(Map.of("locale", "vi-VN", "title", code, "summary", "")))),
                201));
        send(post(ROOT + "/admin/patch-variants/" + variant + "/publish"), null, 204);
        return variant;
    }

    /** A published season patch whose official notes have a link, so changes can be recorded from them. */
    private UUID notesPatch(UUID season, String code) throws Exception {
        UUID variant = seasonPatch(season, code);
        shareSource(variant);
        return variant;
    }

    private void shareSource(UUID variant) throws Exception {
        mvc.perform(put(ROOT + "/admin/patch-variants/" + variant + "/sources")
                .with(jwt().jwt(t -> t.issuer("https://test.example/issuer").subject("editor"))
                        .authorities(new SimpleGrantedAuthority("catalog:read"),
                                new SimpleGrantedAuthority("patch:write")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("sources",
                        List.of(Map.of("url", "https://example.org/official", "label", "Tiếng Việt"))))))
                .andExpect(status().isOk());
    }

    private Map<String, Object> catalogPatchRevision(Map<String, Object> source, UUID patchVariant, int health,
            String name)
            throws Exception {
        UUID hero = uuid(source, "heroId");
        var draft = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"),
                Map.of("rulesetId", ruleset, "sourceRevisionId", source.get("id"),
                        "cause", "GAME_PATCH", "effectiveFromPatchVariantId", patchVariant),
                201);
        draft = send(put(path(hero, id(draft)) + "/combat-stats"), Map.of("expectedDraftVersion", draft.get("version"),
                "values", List.of(Map.of("statKey", "HP", "baseValue", health, "unit", "POINT"))), 200);
        draft = send(put(path(hero, id(draft)) + "/profile"),
                Map.of("expectedDraftVersion", draft.get("version"), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", name)), "roles", List.of("ASSASSIN")),
                200);
        return send(post(path(hero, id(draft)) + "/publish"), Map.of("expectedVersion", draft.get("version")), 200);
    }

    @SuppressWarnings("unchecked")
    private static String profileName(Map<String, Object> changes, String side) {
        var profile = (Map<String, Object>) ((Map<String, Object>) changes.get(side)).get("profile");
        return ((List<Map<String, Object>>) profile.get("translations")).getFirst().get("name").toString();
    }

    @Test
    void draftChangesCompareAFirstDraftWithItsImportedContent() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), id = uuid(draft, "id");
        var changesPath = ROOT + "/admin/heroes/" + hero + "/revisions/" + id + "/draft-changes";
        clock.set(clock.instant().plusSeconds(5));
        draft = send(put(path(hero, id) + "/profile"),
                Map.of("expectedDraftVersion", draft.get("version"), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Imported")), "roles", List.of("MAGE")),
                200);

        var untouched = send(get(changesPath), null, 200);
        assertThat(untouched.get("source")).isNull();
        assertThat(profileName(untouched, "before")).isEqualTo("Imported");
        assertThat(profileName(untouched, "after")).isEqualTo("Imported");

        clock.set(clock.instant().plusSeconds(600));
        send(put(path(hero, id) + "/profile"),
                Map.of("expectedDraftVersion", draft.get("version"), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Edited")), "roles", List.of("MAGE")),
                200);

        var edited = send(get(changesPath), null, 200);
        assertThat(profileName(edited, "before")).isEqualTo("Imported");
        assertThat(profileName(edited, "after")).isEqualTo("Edited");
        send(get(changesPath + "?unknown=1"), null, 400);
    }

    @Test
    void draftChangesCompareAForkWithTheRevisionItCameFrom() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId");
        draft = complete(hero, id(draft), draft);
        var published = send(post(path(hero, id(draft)) + "/publish"),
                Map.of("expectedVersion", number(draft, "version")), 200);
        var publishedName = profileName(send(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + id(published)
                + "/draft-changes"), null, 200), "after");

        var fork = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"), Map.of("rulesetId", ruleset,
                "sourceRevisionId", id(published), "cause", "CONTENT_CORRECTION", "effectiveFromPatchVariantId",
                variant), 201);
        send(put(path(hero, id(fork)) + "/profile"),
                Map.of("expectedDraftVersion", fork.get("version"), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Corrected")), "roles", List.of("ASSASSIN")),
                200);

        var changes = send(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + id(fork) + "/draft-changes"), null,
                200);
        assertThat(((Map<?, ?>) changes.get("source")).get("id")).isEqualTo(id(published).toString());
        assertThat(profileName(changes, "before")).isEqualTo(publishedName);
        assertThat(profileName(changes, "after")).isEqualTo("Corrected");
    }

    @Test
    @SuppressWarnings("unchecked")
    void rolesAndPositionsAlwaysReadInTheSameOrder() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), id = uuid(draft, "id");
        send(put(path(hero, id) + "/profile"),
                Map.of("expectedDraftVersion", draft.get("version"), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Annette")), "roles",
                        List.of("WARRIOR", "SUPPORT", "MAGE", "ASSASSIN"), "positions",
                        List.of("TOP", "SUPPORT", "JUNGLE")),
                200);

        var read = send(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + id), null, 200);
        var profile = (Map<String, Object>) ((Map<String, Object>) read.get("content")).get("profile");

        assertThat((List<String>) profile.get("roles")).containsExactly("ASSASSIN", "MAGE", "SUPPORT", "WARRIOR");
        assertThat((List<String>) profile.get("positions")).containsExactly("JUNGLE", "SUPPORT", "TOP");
    }

    @Test
    void concurrentEditorsCannotOverwriteEachOther() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), id = uuid(draft, "id");
        var executor = Executors.newFixedThreadPool(2);
        var start = new CountDownLatch(1);
        try {
            List<Future<Integer>> results = new ArrayList<>();
            for (String name : List.of("Editor A", "Editor B")) {
                results.add(executor.submit(() -> {
                    start.await();
                    String payload = json.writeValueAsString(Map.of("expectedDraftVersion", 1, "translations",
                            List.of(Map.of("locale", "vi-VN", "name", name)), "roles", List.of("ASSASSIN")));
                    return mvc
                            .perform(put(path(hero, id) + "/profile")
                                    .with(jwt().jwt(t -> t.issuer("https://test.example/issuer").subject(name))
                                            .authorities(new SimpleGrantedAuthority("catalog:read"),
                                                    new SimpleGrantedAuthority("hero:write")))
                                    .contentType(MediaType.APPLICATION_JSON).content(payload))
                            .andReturn().getResponse().getStatus();
                }));
            }
            start.countDown();
            assertThat(List.of(results.get(0).get(10, TimeUnit.SECONDS), results.get(1).get(10, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
            assertThat(
                    jdbc.sql("SELECT version FROM hero.hero_revision WHERE id=?").param(id).query(Long.class).single())
                    .isEqualTo(2L);
            assertThat(jdbc.sql(
                    "SELECT count(*) FROM access.audit_event WHERE aggregate_id=? AND action='HERO_SECTION_UPDATED'")
                    .param(hero).query(Long.class).single()).isEqualTo(1L);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void rejectsCrossHeroCompositionAndDuplicateDrafts() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), id = uuid(draft, "id");
        var other = send(post(ROOT + "/admin/heroes"),
                Map.of("code", "violet", "name", "Violet", "initialLocale", "vi-VN", "rulesetId", ruleset, "releaseId",
                        releaseId(variant)),
                201);
        UUID profile = UUID.fromString((String) ((Map<?, ?>) other.get("sections")).get("profile"));
        assertThatThrownBy(() -> jdbc.sql("UPDATE hero.hero_revision SET profile_revision_id=? WHERE id=?")
                .params(profile, id).update()).isInstanceOf(DataAccessException.class);
        send(post(ROOT + "/admin/heroes/" + hero + "/drafts"),
                Map.of("rulesetId", ruleset, "sourceRevisionId", id, "cause", "CONTENT_CORRECTION"), 409);
        mvc.perform(get(ROOT + "/heroes?region=VN&region=TH")).andExpect(status().isBadRequest());
        mvc.perform(get(ROOT + "/heroes?size=101")).andExpect(status().isBadRequest());
    }

    @Test
    void sectionPagesChangeHistoryPatchPagesAndRevisionReadsKeepTheirJsonShape() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), original = uuid(draft, "id");
        draft = complete(hero, original, draft);
        String p = path(hero, original);
        draft = send(put(p + "/skins"), Map.of("expectedDraftVersion", number(draft, "version"), "skins",
                List.of(Map.of("skinKey", "skin-1", "displayOrder", 0, "artAssetId",
                        assets.get(MediaSemanticType.HERO_SKIN_ART), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Trang phục 1"))))),
                200);
        draft = send(put(p + "/traits"), Map.of("expectedDraftVersion", number(draft, "version"), "traits",
                List.of(Map.of("code", "DASH", "skillKeys", List.of("skill-1"), "translations",
                        List.of(Map.of("locale", "vi-VN", "detail", "Lướt tới"))),
                        Map.of("code", "HARD_CC", "skillKeys", List.of(), "translations", List.of()))),
                200);
        send(post(p + "/publish"), Map.of("expectedVersion", number(draft, "version")), 200);
        var sections = (Map<String, String>) draft.get("sections");

        UUID patch2 = id(send(post(ROOT + "/admin/patches"), Map.of("code", "patch-test-2", "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Hai", "summary", ""))), 201));
        UUID v2 = id(send(post(ROOT + "/admin/patches/" + patch2 + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "TEST", "rulesetOrdinal", 2), 201));
        send(post(ROOT + "/admin/patch-variants/" + v2 + "/publish"), null, 204);
        var fork = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"), Map.of("rulesetId", ruleset,
                "sourceRevisionId", original, "cause", "GAME_PATCH", "effectiveFromPatchVariantId", v2), 201);
        UUID forked = id(fork);
        fork = send(put(path(hero, forked) + "/combat-stats"), Map.of("expectedDraftVersion", 1, "values",
                List.of(Map.of("statKey", "HP", "baseValue", 3600, "unit", "POINT"))), 200);
        send(post(path(hero, forked) + "/publish"), Map.of("expectedVersion", number(fork, "version")), 200);
        send(post(ROOT + "/admin/patch-variants/" + v2 + "/hero-changes"), Map.of("heroId", hero,
                "fromHeroRevisionId", original, "toHeroRevisionId", forked, "summaryTranslations",
                List.of(Map.of("locale", "vi-VN", "summary", "Tăng máu")), "changes",
                List.of(Map.of("type", "STAT", "statKey", "HP", "oldValue", 3500, "newValue", 3600, "unit", "POINT",
                        "changeKind", "BUFF"),
                        Map.of("type", "MECHANIC", "mechanicKey", "passive-shield", "description", "Khiên mới",
                                "changeKind", "ADJUSTMENT"),
                        Map.of("type", "OTHER", "description", "Sửa lỗi", "changeKind", "ADJUSTMENT"))),
                201);
        release(v2, VN, "2026-10-16T00:00:00Z", 201);
        clock.set(Instant.parse("2026-10-16T00:00:01Z"));

        assertThat(names(read(ROOT + "/hero-profile-revisions/" + sections.get("profile")))).containsExactly("id",
                "content");
        assertThat(names(read(ROOT + "/hero-profile-revisions/" + sections.get("profile")).path("content")))
                .containsExactly("roles", "positions", "name", "title", "summary", "lore", "strengths",
                        "weaknesses", "counterTips", "actualLocale", "fallbackApplied");
        assertThat(read(ROOT + "/hero-profile-revisions/" + sections.get("profile") + "?locale=en-US")
                .path("content").path("fallbackApplied").asBoolean()).isTrue();
        assertThat(names(read(ROOT + "/hero-overview-rating-revisions/" + sections.get("overviewRatings"))
                .path("content"))).containsExactly("scaleCode", "survivability", "attackDamage", "skillEffects",
                        "difficulty", "derived");
        assertThat(names(read(ROOT + "/hero-stats-revisions/" + sections.get("combatStats")).path("content")))
                .containsExactly("values");
        var skills = read(ROOT + "/hero-skills-revisions/" + sections.get("skills")).path("content");
        assertThat(names(skills)).containsExactly("skills", "traits");
        assertThat(names(skills.path("skills").get(0))).containsExactly("skillKey", "kind", "formKey",
                "displayOrder", "iconAssetId", "effects", "stateIcons", "name", "description", "summary",
                "variantKind", "condition", "actualLocale", "fallbackApplied");
        assertThat(names(skills.path("traits").get(0))).containsExactly("code", "skillKeys", "detail",
                "actualLocale", "fallbackApplied");
        assertThat(skills.path("traits").get(1).path("actualLocale").isNull()).isTrue();
        assertThat(names(read(ROOT + "/hero-skins-revisions/" + sections.get("skins")).path("content")
                .path("skins").get(0))).containsExactly("skinKey", "displayOrder", "artAssetId", "rarityCode",
                        "headAssetId", "portraitAssetId", "images", "name", "description", "acquisitionNote",
                        "translatedFrom", "actualLocale", "fallbackApplied");
        assertThat(names(read(ROOT + "/hero-media-binding-revisions/" + sections.get("mediaBindings"))
                .path("content"))).containsExactly("bindings", "images");

        var history = read(ROOT + "/heroes/" + hero + "/changes");
        assertThat(names(history)).containsExactly("items", "page", "size", "totalElements");
        var entry = history.path("items").get(0);
        assertThat(names(entry)).containsExactly("id", "overallKind", "assessmentVersion", "heroId", "heroCode",
                "patchVariantId", "fromHeroRevisionId", "toHeroRevisionId", "sourceKind", "introducesHero",
                "actualLocale", "summary", "changes", "patch");
        assertThat(entry.path("changes").valueStream().map(DomainCoreIntegrationTest::names)).containsExactly(
                List.of("id", "changeKind", "sortOrder", "type", "statKey", "oldValue", "newValue", "unitCode"),
                List.of("id", "changeKind", "sortOrder", "type", "mechanicKey", "description", "previous"),
                List.of("id", "changeKind", "sortOrder", "type", "description"));
        var patchFields = List.of("id", "code", "sequence", "locale", "title", "summary", "description",
                "actualLocale", "fallbackApplied", "region", "requestedLocale", "variantId", "rulesetId",
                "effectiveAt", "sources", "markets", "testOpenedOn");
        assertThat(names(entry.path("patch"))).containsExactlyElementsOf(patchFields);
        assertThat(names(read(ROOT + "/patches/" + patch2))).containsExactlyElementsOf(patchFields);
        assertThat(names(read(ROOT + "/patches").path("items").get(0))).containsExactlyElementsOf(patchFields);
        var patchChanges = read(ROOT + "/patches/" + patch2 + "/changes");
        assertThat(names(patchChanges)).containsExactly("patch", "variantId", "effectiveAt", "items", "page",
                "size", "totalElements");
        assertThat(names(patchChanges.path("items").get(0))).doesNotContain("patch").contains("changes");
        assertThat(read(ROOT + "/admin/patch-variants/" + v2 + "/hero-changes").get(0).has("patch")).isFalse();

        var revision = read(ROOT + "/admin/heroes/" + hero + "/revisions/" + original);
        assertThat(names(revision)).containsExactly("revision", "content");
        assertThat(names(revision.path("content"))).containsExactly("profile", "overviewRatings", "combatStats",
                "skills", "skins", "mediaBindings");
        assertThat(revision.path("content").path("profile").has("sources")).isTrue();
    }

    private JsonNode read(String path) throws Exception {
        return json.readTree(mvc.perform(get(path).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private static List<String> names(JsonNode node) {
        return node.propertyStream().map(Map.Entry::getKey).toList();
    }

    private Map<String, Object> create() throws Exception {
        seedImportSeason();
        return send(post(ROOT + "/admin/heroes"),
                Map.of("code", "nakroth", "initialLocale", "vi-VN", "name", "Nakroth", "rulesetId", ruleset,
                        "releaseId", releaseId(variant)),
                201);
    }

    private Map<String, Object> complete(UUID hero, UUID id, Map<String, Object> draft) throws Exception {
        String p = path(hero, id);
        long version = number(draft, "version");
        draft = send(put(p + "/profile"), Map.of("expectedDraftVersion", version, "translations",
                List.of(Map.of("locale", "vi-VN", "name", "Nakroth")), "roles", List.of("ASSASSIN")), 200);
        draft = send(
                put(p + "/overview-ratings"), Map.of("expectedDraftVersion", number(draft, "version"), "scaleCode",
                        "GAME_OVERVIEW_10", "survivability", 5, "attackDamage", 8, "skillEffects", 6, "difficulty", 8),
                200);
        draft = send(put(p + "/combat-stats"), Map.of("expectedDraftVersion", number(draft, "version"), "values",
                List.of(Map.of("statKey", "HP", "baseValue", 3500, "unit", "POINT")), "sources",
                List.of(Map.of("label", "Verified fixture", "sourceUrl", "https://example.org/fixture",
                        "verificationState", "VERIFIED"))),
                200);
        draft = send(put(p + "/skills"), Map.of("expectedDraftVersion", number(draft, "version"), "skills",
                List.of(Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0, "iconAssetId",
                        assets.get(MediaSemanticType.HERO_SKILL_ICON), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Chiêu 1", "description", "Mô tả đã kiểm chứng")),
                        "effects", List.of()))),
                200);
        draft = send(put(p + "/skins"), Map.of("expectedDraftVersion", number(draft, "version"), "skins", List.of()),
                200);
        return send(put(p + "/media-bindings"),
                Map.of("expectedDraftVersion", number(draft, "version"), "bindings",
                        Map.of("HEAD", assets.get(MediaSemanticType.HERO_HEAD), "PORTRAIT",
                                assets.get(MediaSemanticType.HERO_PORTRAIT), "SPLASH",
                                assets.get(MediaSemanticType.HERO_SPLASH))),
                200);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> heroChanges(UUID variantId) throws Exception {
        var response = mvc.perform(get(ROOT + "/admin/patch-variants/" + variantId + "/hero-changes")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))).andExpect(status().isOk())
                .andReturn().getResponse();
        return json.readValue(response.getContentAsString(), List.class);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> changeOfType(Map<String, Object> changeSet, String type) {
        return ((List<Map<String, Object>>) changeSet.get("changes")).stream()
                .filter(change -> type.equals(change.get("type"))).findFirst().orElseThrow();
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> publishReadiness() throws Exception {
        var response = mvc.perform(get(ROOT + "/admin/heroes/publish-readiness")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))).andExpect(status().isOk())
                .andReturn().getResponse();
        return json.readValue(response.getContentAsString(), List.class);
    }

    @Test
    @SuppressWarnings("unchecked")
    void publishReadinessReportsWhatThePublishRulesReadForEveryHero() throws Exception {
        String list = ROOT + "/admin/heroes/publish-readiness";
        assertThat(publishReadiness()).isEmpty();
        mvc.perform(get(list).with(jwt().authorities(new SimpleGrantedAuthority("hero:write"))))
                .andExpect(status().isForbidden());
        send(get(list).param("unknown", "1"), null, 400);

        var draft = create();
        UUID hero = uuid(draft, "heroId"), draftId = id(draft);
        UUID head = assets.get(MediaSemanticType.HERO_HEAD);
        when(media.findAll(any())).thenAnswer(call -> ((Collection<UUID>) call.getArgument(0)).contains(head)
                ? Map.of(head, media.find(head).orElseThrow())
                : Map.of());

        var row = publishReadiness().getFirst();
        var open = ((List<Map<String, Object>>) row.get("drafts")).getFirst();
        assertThat(row).containsEntry("code", "nakroth").containsEntry("headUrl", null);
        assertThat(open).containsEntry("revisionId", draftId.toString()).containsEntry("observedStats", false)
                .containsEntry("skinsSaved", true);
        assertThat((List<?>) ((Map<String, Object>) open.get("profile")).get("roles")).isEmpty();
        assertThat(((Map<String, Object>) open.get("overviewRatings")).get("scaleCode")).isNull();

        draft = complete(hero, draftId, draft);
        send(put(path(hero, draftId) + "/profile"), Map.of("expectedDraftVersion", number(draft, "version"),
                "translations", List.of(Map.of("locale", "vi-VN", "name", "Nakroth", "lore", "Never in this list.")),
                "roles", List.of("ASSASSIN")), 200);
        row = publishReadiness().getFirst();
        open = ((List<Map<String, Object>>) row.get("drafts")).getFirst();
        assertThat(row).containsEntry("headUrl", "/media/" + head + "/v1.webp");
        assertThat(row.get("names")).isEqualTo(List.of(Map.of("locale", "vi-VN", "name", "Nakroth")));
        assertThat((Map<String, Object>) open.get("profile"))
                .containsEntry("translations", List.of(Map.of("locale", "vi-VN", "name", "Nakroth")))
                .containsEntry("roles", List.of("ASSASSIN"));
        assertThat((Map<String, Object>) open.get("overviewRatings")).containsEntry("scaleCode", "GAME_OVERVIEW_10")
                .containsEntry("difficulty", 8);
        assertThat((Map<String, Object>) open.get("combatStats")).containsEntry("values", List.of("HP"));
        assertThat((Map<String, Object>) open.get("skills")).containsEntry("skills",
                List.of(Map.of("skillKey", "skill-1", "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Chiêu 1", "description", "Mô tả đã kiểm chứng")))));
        assertThat((Map<String, Object>) ((Map<String, Object>) open.get("mediaBindings")).get("bindings"))
                .containsOnlyKeys("HEAD", "PORTRAIT", "SPLASH");

        // A published revision stays listed once its draft is gone, and it still names the hero.
        draft = send(get(path(hero, draftId)), null, 200);
        var revision = (Map<String, Object>) draft.get("revision");
        send(post(path(hero, draftId) + "/publish"), Map.of("expectedVersion", number(revision, "version")), 200);
        var published = publishReadiness().getFirst();
        assertThat((List<?>) published.get("drafts")).isEmpty();
        assertThat(((List<Map<String, Object>>) published.get("revisions")).getFirst())
                .containsEntry("state", "PUBLISHED");
        assertThat((List<?>) published.get("names")).hasSize(1);
        assertThat(published).containsEntry("headUrl", "/media/" + head + "/v1.webp");
    }

    @Test
    @SuppressWarnings("unchecked")
    void publishReadinessReadsObservedStatsAtTheDraftPatchAndLeavesDiscardedRevisionsOut() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), draftId = id(draft);
        draft = complete(hero, draftId, draft);
        String path = path(hero, draftId);
        var capture = Map.of("method", "MANUAL_VISUAL_TRANSCRIPTION", "scope", "DISPLAYED_SNAPSHOT_NOT_LEVEL_ONE",
                "values", Map.of("health", 3500));
        for (String code : List.of("another-patch", "patch-test-1")) {
            var effect = Map.of("effectType", "SOURCE_SNAPSHOT", "metadata",
                    Map.of("patchCode", code, "observedAttributes", capture));
            var skill = Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0,
                    "translations", List.of(Map.of("locale", "vi-VN", "name", "Wave", "description", "Wave")),
                    "effects", List.of(effect));
            draft = send(put(path + "/skills"), Map.of("expectedDraftVersion", number(draft, "version"),
                    "skills", List.of(skill)), 200);
            var open = ((List<Map<String, Object>>) publishReadiness().getFirst().get("drafts")).getFirst();
            assertThat(open).containsEntry("observedStats", "patch-test-1".equals(code));
            assertThat(open.toString()).doesNotContain("SOURCE_SNAPSHOT");
        }

        send(post(path + "/discard"), Map.of("expectedVersion", number(draft, "version")), 200);
        var row = publishReadiness().getFirst();
        assertThat(row).containsEntry("code", "nakroth").containsEntry("names", List.of());
        assertThat((List<?>) row.get("revisions")).isEmpty();
        assertThat((List<?>) row.get("drafts")).isEmpty();
    }

    @Test
    void publishReadinessRunsTheSameQueriesWhateverTheNumberOfHeroes() throws Exception {
        var statistics = entityManagers.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        try {
            create();
            statistics.clear();
            assertThat(publishReadiness()).hasSize(1);
            long one = statistics.getPrepareStatementCount();

            for (String code : List.of("airi", "butterfly", "capheny")) {
                send(post(ROOT + "/admin/heroes"), Map.of("code", code, "initialLocale", "vi-VN", "name", code,
                        "rulesetId", ruleset, "releaseId", releaseId(variant)), 201);
            }
            statistics.clear();
            assertThat(publishReadiness()).hasSize(4);

            assertThat(statistics.getPrepareStatementCount()).isEqualTo(one);
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }

    @Test
    void heroNamesJoinTheProfileWithTheStoredNamesOfOtherMarkets() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId");
        draft = complete(hero, id(draft), draft);
        send(post(path(hero, id(draft)) + "/publish"), Map.of("expectedVersion", draft.get("version")), 200);
        UUID draftOnly = uuid(send(post(ROOT + "/admin/heroes"), Map.of("code", "airi", "initialLocale", "vi-VN",
                "name", "Airi", "rulesetId", ruleset, "releaseId", releaseId(variant)), 201), "heroId");
        assertThat(heroNames()).singleElement()
                .satisfies(entry -> assertThat(entry).containsEntry("heroId", hero.toString()));

        var settings = send(get(ROOT + "/admin/reference-settings"), null, 200);
        send(put(ROOT + "/admin/reference-settings"), Map.of("expectedVersion", settings.get("version"), "settings",
                Map.of("schemaVersion", 1, "autoRecognize", true, "fallbackLocale", "vi-VN", "entities", List.of(
                        Map.of("id", hero.toString(), "kind", "hero", "translations", List.of(
                                Map.of("locale", "zh-TW", "name", "納克羅斯", "aliases", List.of(), "description", ""),
                                Map.of("locale", "vi-VN", "name", "Outdated name", "aliases", List.of("Nak"),
                                        "description", ""))),
                        Map.of("id", draftOnly.toString(), "kind", "hero", "translations", List.of(
                                Map.of("locale", "zh-TW", "name", "Hidden", "aliases", List.of(), "description",
                                        "")))))),
                200);

        // The profile's own name stays, a stored entry adds its aliases there, and a draft hero is not told of.
        assertThat(heroNames()).singleElement().satisfies(entry -> {
            assertThat((List<Map<String, Object>>) entry.get("names")).extracting(name -> name.get("locale"))
                    .containsExactly("vi-VN", "zh-TW");
            assertThat((List<Map<String, Object>>) entry.get("names")).first()
                    .satisfies(name -> assertThat(name).doesNotContainEntry("name", "Outdated name")
                            .containsEntry("aliases", List.of("Nak")));
            assertThat((List<Map<String, Object>>) entry.get("names")).last()
                    .satisfies(name -> assertThat(name).containsEntry("name", "納克羅斯"));
        });
        send(get(ROOT + "/hero-names").param("locale", "vi-VN"), null, 400);
    }

    private List<Map<String, Object>> heroNames() throws Exception {
        return (List<Map<String, Object>>) send(get(ROOT + "/hero-names"), null, 200).get("heroes");
    }

    @Test
    void heroShopAppliesWithoutADraftAndKeepsUnreviewedEntriesOffThePublicSite() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId");
        String admin = ROOT + "/admin/heroes/" + hero + "/shop";
        String published = ROOT + "/heroes/" + hero + "/shop";

        send(put(admin), Map.of("availability", "ON_SALE", "goldPrice", 13888, "voucherPrice", 359, "needsReview", true,
                "note", "Check in game."), 200);
        assertThat((Map<String, Object>) send(get(admin), null, 200).get("price")).containsEntry("goldPrice", 13888)
                .containsEntry("needsReview", true).containsEntry("note", "Check in game.");
        assertThat(send(get(published), null, 200).get("price")).isNull();

        assertThat((List<Map<String, Object>>) send(get(ROOT + "/hero-prices"), null, 200).get("prices"))
                .noneMatch(entry -> hero.toString().equals(entry.get("heroId")));

        send(put(admin), Map.of("availability", "ON_SALE", "goldPrice", 13888, "voucherPrice", 359), 200);
        assertThat((Map<String, Object>) send(get(published), null, 200).get("price"))
                .containsEntry("voucherPrice", 359).doesNotContainEntry("note", "Check in game.");
        assertThat((List<Map<String, Object>>) send(get(ROOT + "/hero-prices"), null, 200).get("prices"))
                .filteredOn(entry -> hero.toString().equals(entry.get("heroId"))).singleElement()
                .satisfies(entry -> assertThat(entry).containsEntry("goldPrice", 13888)
                        .containsEntry("voucherPrice", 359).doesNotContainKey("note"));
        send(get(ROOT + "/hero-prices").param("at", "2020-01-01"), null, 400);

        // A later price adds a step, and an older view still sees what held then.
        send(put(admin), Map.of("availability", "ON_SALE", "goldPrice", 100, "capturedOn", "2020-01-10"), 200);
        send(put(admin), Map.of("availability", "ON_SALE", "goldPrice", 200, "capturedOn", "2020-06-10"), 200);
        assertThat((Map<String, Object>) send(get(published + "?at=2020-03-01"), null, 200).get("price"))
                .containsEntry("goldPrice", 100);
        assertThat((Map<String, Object>) send(get(published + "?at=2020-06-10"), null, 200).get("price"))
                .containsEntry("goldPrice", 200);
        assertThat(send(get(published + "?at=2019-12-31"), null, 200).get("price")).isNull();
        assertThat((Map<String, Object>) send(get(published), null, 200).get("price"))
                .containsEntry("goldPrice", 13888);
        assertThat((List<?>) send(get(admin), null, 200).get("priceHistory")).hasSize(3);
        assertThat(send(get(published), null, 200).get("priceHistory")).isNull();

        // A step still under review does not hide the last confirmed one.
        send(put(admin), Map.of("availability", "ON_SALE", "goldPrice", 300, "capturedOn", "2020-07-10", "needsReview",
                true), 200);
        assertThat((Map<String, Object>) send(get(published + "?at=2020-08-01"), null, 200).get("price"))
                .containsEntry("goldPrice", 200);

        send(delete(admin + "/prices/2020-07-10"), null, 204);
        send(delete(admin + "/prices/2020-07-10"), null, 404);
        assertThat((List<?>) send(get(admin), null, 200).get("priceHistory")).hasSize(3);

        // Another market's price stands beside this one and never fills in for it (ADR-072).
        send(put(admin).param("region", "TW"),
                Map.of("availability", "ON_SALE", "goldPrice", 20888, "voucherPrice", 590,
                        "sourceUrl", "https://moba.garena.tw/news/show/5500"),
                200);
        send(put(admin).param("region", "TH"), Map.of("availability", "ON_SALE", "goldPrice", 1, "needsReview", true),
                200);
        assertThat((List<Map<String, Object>>) send(get(published), null, 200).get("otherMarkets")).singleElement()
                .satisfies(entry -> {
                    assertThat(entry).containsEntry("region", "TW");
                    assertThat((Map<String, Object>) entry.get("price")).containsEntry("goldPrice", 20888)
                            .containsEntry("sourceUrl", "https://moba.garena.tw/news/show/5500");
                });
        assertThat((List<?>) send(get(admin), null, 200).get("otherMarkets")).hasSize(2);
        var elsewhere = send(get(published).param("region", "ID"), null, 200);
        assertThat(elsewhere.get("price")).isNull();
        assertThat((List<?>) elsewhere.get("otherMarkets")).hasSize(2);
        assertThat(send(put(admin).param("region", "ID"), Map.of("availability", "NOT_RELEASED", "goldPrice", 1), 200))
                .doesNotContainEntry("goldPrice", 1);
        send(put(admin), Map.of("availability", "ON_SALE", "sourceUrl", "javascript:alert(1)"), 400);

        send(put(admin), Map.of("availability", "SOMETIMES"), 422);
        send(put(admin + "/skins/no-such-skin"), Map.of("method", "EVENT"), 404);
        send(put(ROOT + "/admin/heroes/" + UUID.randomUUID() + "/shop"), Map.of("availability", "ON_SALE"), 404);
    }

    @Test
    void heroCatalogFacetsFilterTheSelectedSnapshotBeforePagination() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), revisionId = id(draft);
        draft = complete(hero, revisionId, draft);
        draft = catalogPositions(draft, "JUNGLE", "TOP");
        draft = catalogSource(draft,
                Map.of("reviewFlags", List.of(Map.of("field", "description", "note", "Source is incomplete."))));
        send(post(ROOT + "/admin/heroes"), Map.of("code", "airi", "initialLocale", "vi-VN", "name", "Airi",
                "rulesetId", ruleset, "releaseId", releaseId(variant)), 201);

        String filtered = ROOT + "/admin/heroes?role=MAGE,ASSASSIN&position=mid,rung&hasWarnings=true&size=1";
        var first = send(get(filtered), null, 200);
        assertThat(first.get("totalElements")).isEqualTo(1);
        assertThat(((List<Map<String, Object>>) first.get("items")).getFirst().get("id")).isEqualTo(hero.toString());
        assertThat((List<?>) send(get(filtered + "&page=1"), null, 200).get("items")).isEmpty();
        assertThat(send(get(ROOT + "/admin/heroes?position=mid"), null, 200).get("totalElements")).isEqualTo(0);
        assertThat(send(get(ROOT + "/admin/heroes?role=MAGE"), null, 200).get("totalElements")).isEqualTo(0);
        send(get(ROOT + "/admin/heroes?role=UNKNOWN"), null, 400);
        send(get(ROOT + "/admin/heroes?position=unknown"), null, 400);

        draft = send(post(path(hero, revisionId) + "/publish"), Map.of("expectedVersion", draft.get("version")), 200);
        var newer = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"), Map.of("sourceRevisionId", revisionId,
                "cause", "CONTENT_CORRECTION", "rulesetId", ruleset), 201);
        newer = catalogPositions(newer, "MID");
        newer = catalogSource(newer, Map.of("reviewFlags",
                List.of(Map.of("field", "description", "note", "Source is incomplete.", "reviewResolution",
                        "RESOLVED")),
                "heroReviewFlags", List.of(Map.of("type", "not_visible_in_source", "field", "heroLevel"),
                        Map.of("type", "visual_bar_measurement"))));
        assertThat(send(get(ROOT + "/admin/heroes?hasWarnings=true"), null, 200).get("totalElements")).isEqualTo(0);
        assertThat(send(get(ROOT + "/admin/heroes?role=ASSASSIN&position=mid&hasWarnings=false"), null, 200)
                .get("totalElements")).isEqualTo(1);
        assertThat(send(get(ROOT + "/admin/heroes?position=rung"), null, 200).get("totalElements")).isEqualTo(0);

        newer = catalogSource(newer, Map.of("review_flags", List.of(Map.of("note", "Legacy warning."))));
        assertThat(send(get(ROOT + "/admin/heroes?hasWarnings=true"), null, 200).get("totalElements")).isEqualTo(1);
        catalogSource(newer,
                Map.of("reviewFlags", List.of(), "review_flags", List.of(Map.of("note", "Superseded alias.")),
                        "heroReviewFlags", List.of()));
        assertThat(send(get(ROOT + "/admin/heroes?hasWarnings=true"), null, 200).get("totalElements")).isEqualTo(0);
    }

    private Map<String, Object> catalogPositions(Map<String, Object> draft, String... positions) throws Exception {
        return send(put(path(uuid(draft, "heroId"), id(draft)) + "/profile"),
                Map.of("expectedDraftVersion", draft.get("version"), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Catalog hero")), "roles", List.of("ASSASSIN"),
                        "positions", List.of(positions)),
                200);
    }

    private Map<String, Object> catalogSource(Map<String, Object> draft, Map<String, Object> metadata)
            throws Exception {
        return send(put(path(uuid(draft, "heroId"), id(draft)) + "/skills"),
                Map.of("expectedDraftVersion", draft.get("version"),
                        "skills", List.of(Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0,
                                "iconAssetId", assets.get(MediaSemanticType.HERO_SKILL_ICON), "translations",
                                List.of(Map.of("locale", "vi-VN", "name", "Skill", "description", "Verified text")),
                                "effects", List.of(Map.of("effectType", "SOURCE_SNAPSHOT", "metadata", metadata))))),
                200);
    }

    @Test
    void importsPreviewWithoutWritesAndRejectStaleConfirmation() throws Exception {
        seedImportSeason();
        Map<String, Object> request = new HashMap<>();
        request.put("code", "import-hero");
        request.put("rulesetId", ruleset);
        request.put("releaseId", releaseId(variant));
        request.put("mode", "BASELINE");
        request.put("locale", "vi-VN");
        request.put("values", Map.of("name", "Imported", "roles", List.of("ASSASSIN")));
        request.put("policies", Map.of());
        var preview = send(post(ROOT + "/admin/heroes/import/preview"), request, 200);
        assertThat(preview.get("heroId")).isNull();
        assertThat(send(get(ROOT + "/admin/heroes"), null, 200).get("totalElements")).isEqualTo(0);
        var result = send(post(ROOT + "/admin/heroes/import/apply"), request, 200);
        assertThat(result.get("heroId")).isNotNull();
        send(post(ROOT + "/admin/heroes/import/apply"), request, 409);
        request.put("expectedRevisionId", result.get("revisionId"));
        request.put("expectedVersion", result.get("version"));
        request.put("values", Map.of("name", "Replacement", "summary", "Added summary"));
        var fill = send(post(ROOT + "/admin/heroes/import/preview"), request, 200);
        assertThat((Map<String, Object>) fill.get("after")).containsEntry("name", "Imported").containsEntry("summary",
                "Added summary");
        request.put("policies", Map.of("name", "OVERWRITE"));
        send(post(ROOT + "/admin/heroes/import/apply"), request, 200);
        send(post(ROOT + "/admin/heroes/import/apply"), request, 409);
        request.put("values", Map.of("unknownColumn", "value"));
        send(post(ROOT + "/admin/heroes/import/preview"), request, 422);
    }

    @Test
    void incompleteImportPersistsDraftAndReportsMissingPublicationData() throws Exception {
        seedImportSeason();
        var skill = Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 0,
                "effects", List.of(Map.of("effectType", "SOURCE_SNAPSHOT", "metadata",
                        Map.of("reviewFlags", List.of(Map.of("type", "clipped_text"))))),
                "translations", List.of(Map.of("locale", "vi-VN", "name", "Skill")));
        var input = Map.of("code", "incomplete", "rulesetId", ruleset, "releaseId", releaseId(variant),
                "mode", "BASELINE", "locale", "vi-VN", "policies", Map.of(),
                "values", Map.of("name", "Incomplete", "skills", List.of(skill)));
        var preview = send(post(ROOT + "/admin/heroes/import/preview"), input, 200);
        assertThat(preview.get("canApply")).isEqualTo(true);
        assertThat((List<Map<String, Object>>) preview.get("warnings"))
                .extracting(warning -> warning.get("code"), warning -> warning.get("skillKey"))
                .contains(tuple("MISSING_ROLES", null), tuple("SKILL_SOURCE_NEEDS_REVIEW", "skill-1"));
        var result = send(post(ROOT + "/admin/heroes/import/apply"), input, 200);
        assertThat(result.get("heroId")).isNotNull();
        send(post(path(uuid(result, "heroId"), uuid(result, "revisionId")) + "/publish"),
                Map.of("expectedVersion", result.get("version")), 422);
    }

    @Test
    void importsStructuredStatsAndDerivedRatingsWithPoliciesAndKeepsUnmappedSections() throws Exception {
        seedImportSeason();
        var ratings = Map.of("scaleCode", "GAME_OVERVIEW_10", "survivability", 5, "attackDamage", 7,
                "skillEffects", 8, "difficulty", 6, "derived", true,
                "sources", List.of(Map.of("label", "Visual segment count", "verificationState", "UNVERIFIED",
                        "note", "Representative screenshot, not official numeric ratings")));
        var stats = Map.of("values", List.of(Map.of("statKey", "PHYSICAL_ATTACK", "baseValue", 180, "unit", "POINT"),
                Map.of("statKey", "HP", "baseValue", 3500, "unit", "POINT")), "sources", List.of());
        Map<String, Object> input = new HashMap<>(Map.of("code", "measured-hero", "rulesetId", ruleset,
                "releaseId", releaseId(variant), "mode", "BASELINE", "locale", "vi-VN", "policies", Map.of(),
                "values", Map.of("name", "Measured", "overviewRatings", ratings, "combatStats", stats)));
        var result = send(post(ROOT + "/admin/heroes/import/apply"), input, 200);
        var heroId = result.get("heroId");
        var revisionId = result.get("revisionId");
        var detail = send(get(ROOT + "/admin/heroes/" + heroId + "/revisions/" + revisionId), null, 200);
        var content = (Map<String, Object>) detail.get("content");
        assertThat((Map<String, Object>) content.get("overviewRatings")).containsEntry("derived", true)
                .containsEntry("attackDamage", 7);
        assertThat((List<?>) ((Map<?, ?>) content.get("combatStats")).get("values")).hasSize(2);
        input.put("expectedRevisionId", revisionId);
        input.put("expectedVersion", result.get("version"));
        var repeat = send(post(ROOT + "/admin/heroes/import/preview"), input, 200);
        assertThat(repeat.get("changed")).isEqualTo(false);
        var changedStats = Map.of("values", List.of(Map.of("statKey", "HP", "baseValue", 3700, "unit", "POINT")),
                "sources", List.of());
        input.put("values", Map.of("combatStats", changedStats));
        var fill = send(post(ROOT + "/admin/heroes/import/preview"), input, 200);
        assertThat(fill.get("changed")).isEqualTo(false);
        input.put("policies", Map.of("combatStats", "OVERWRITE"));
        var update = send(post(ROOT + "/admin/heroes/import/apply"), input, 200);
        assertThat(((Map<String, Object>) update.get("after")).get("overviewRatings"))
                .isEqualTo(((Map<String, Object>) result.get("after")).get("overviewRatings"));
        assertThat((List<?>) ((Map<?, ?>) ((Map<?, ?>) update.get("after")).get("combatStats")).get("values"))
                .hasSize(1);
        input.put("values", Map.of("overviewRatings", Map.of("scaleCode", "GAME_OVERVIEW_10", "survivability", 99,
                "attackDamage", 1, "skillEffects", 1, "difficulty", 1, "derived", false, "sources", List.of())));
        input.put("policies", Map.of("overviewRatings", "OVERWRITE"));
        send(post(ROOT + "/admin/heroes/import/preview"), input, 422);
    }

    @Test
    void initialBaselineCanMoveToVerifiedObservationContextWithoutLosingMedia() throws Exception {
        var draft = create();
        UUID hero = uuid(draft, "heroId"), draftId = id(draft);
        draft = complete(hero, draftId, draft);
        var beforeSections = draft.get("sections");
        var earlier = id(send(post(ROOT + "/admin/season-patches"), Map.of("seasonId", seasonId(), "rulesetId",
                ruleset,
                "patch", Map.of("code", "earlier-observation", "translations",
                        List.of(Map.of("locale", "vi-VN", "title", "Earlier observation", "summary", "")))),
                201));
        long expected = number(draft, "version");
        String endpoint = path(hero, draftId) + "/baseline-context";
        var moved = send(post(endpoint), Map.of("expectedVersion", expected, "contextId", earlier), 200);
        assertThat(moved.get("effectiveFromPatchVariantId")).isEqualTo(earlier.toString());
        assertThat(moved.get("sections")).isEqualTo(beforeSections);
        assertThat(number(moved, "version")).isEqualTo(expected + 1);
        send(post(endpoint), Map.of("expectedVersion", expected, "contextId", variant), 409);
        var noOp = send(post(endpoint), Map.of("expectedVersion", expected + 1, "contextId", earlier), 200);
        assertThat(number(noOp, "version")).isEqualTo(expected + 1);
        send(post(ROOT + "/admin/patch-variants/" + earlier + "/publish"), null, 204);
        var published = send(post(path(hero, draftId) + "/publish"), Map.of("expectedVersion", expected + 1), 200);
        send(post(endpoint), Map.of("expectedVersion", published.get("version"), "contextId", variant), 409);
        var correction = send(post(ROOT + "/admin/heroes/" + hero + "/drafts"),
                Map.of("rulesetId", ruleset, "sourceRevisionId", draftId, "cause", "CONTENT_CORRECTION"), 201);
        send(post(path(hero, id(correction)) + "/baseline-context"),
                Map.of("expectedVersion", correction.get("version"), "contextId", variant), 422);
        send(post(path(hero, id(correction)) + "/discard"),
                Map.of("expectedVersion", correction.get("version")), 200);
        var historical = send(post(ROOT + "/admin/heroes/import/apply"), Map.of("code", "nakroth", "rulesetId",
                ruleset, "contextId", releaseId(variant), "mode", "BASELINE", "locale", "vi-VN", "policies", Map.of(),
                "values", Map.of("name", "Historical observation")), 200);
        send(post(path(hero, uuid(historical, "revisionId")) + "/baseline-context"),
                Map.of("expectedVersion", historical.get("version"), "contextId", earlier), 422);
        var foreignRuleset = id(
                send(post(ROOT + "/admin/rulesets"), Map.of("code", "OTHER", "description", "Other ruleset"), 201));
        var foreignPatch = id(send(post(ROOT + "/admin/season-patches"), Map.of("seasonId", seasonId(), "rulesetId",
                foreignRuleset, "patch", Map.of("code", "foreign-observation", "translations",
                        List.of(Map.of("locale", "vi-VN", "title", "Foreign", "summary", "")))),
                201));
        var initial = send(post(ROOT + "/admin/heroes"), Map.of("code", "unpublished-observation", "initialLocale",
                "vi-VN", "name", "Observation", "rulesetId", ruleset, "contextId", earlier), 201);
        send(post(path(uuid(initial, "heroId"), id(initial)) + "/baseline-context"),
                Map.of("expectedVersion", initial.get("version"), "contextId", foreignPatch), 422);
    }

    @Test
    void sharedSeasonsHaveExplicitOrderAndIndependentMarketSchedules() throws Exception {
        var first = send(post(ROOT + "/admin/seasons"), Map.of("code", "2026-s1", "displayName", "S1 2026"), 201);
        var second = send(post(ROOT + "/admin/seasons"), Map.of("code", "2026-s2", "displayName", "S2 2026"), 201);
        var history = send(post(ROOT + "/admin/seasons"),
                Map.of("code", "2025-s4", "displayName", "S4 2025", "beforeSeasonId", first.get("id")), 201);
        assertThat(history).containsEntry("ordinal", 1);
        assertThat(jdbc.sql("SELECT ordinal FROM patch.ranked_season WHERE id=?").param(id(first)).query(Long.class)
                .single()).isEqualTo(2L);
        send(post(ROOT + "/admin/seasons/" + first.get("id") + "/schedules"),
                Map.of("regionId", VN, "startsAt", "2026-01-01T00:00:00Z", "endsAt", "2026-04-01T00:00:00Z"), 201);
        send(post(ROOT + "/admin/seasons/" + first.get("id") + "/schedules"),
                Map.of("regionId", TH, "startsAt", "2026-01-15T00:00:00Z", "endsAt", "2026-04-15T00:00:00Z"), 201);
        send(post(ROOT + "/admin/seasons/" + second.get("id") + "/schedules"),
                Map.of("regionId", VN, "startsAt", "2026-03-01T00:00:00Z", "endsAt", "2026-06-01T00:00:00Z"), 409);
        UUID later = id(send(post(ROOT + "/admin/season-patches"),
                Map.of("seasonId", second.get("id"), "rulesetId", ruleset, "patch", Map.of("code", "later-shared",
                        "translations", List.of(Map.of("locale", "vi-VN", "title", "Later", "summary", "")))),
                201));
        UUID earlier = id(send(post(ROOT + "/admin/season-patches"),
                Map.of("seasonId", first.get("id"), "rulesetId", ruleset, "patch", Map.of("code", "earlier-shared",
                        "translations", List.of(Map.of("locale", "vi-VN", "title", "Earlier", "summary", "")))),
                201));
        long a = jdbc.sql("SELECT ruleset_ordinal FROM patch.patch_variant WHERE id=?").param(earlier).query(Long.class)
                .single();
        long b = jdbc.sql("SELECT ruleset_ordinal FROM patch.patch_variant WHERE id=?").param(later).query(Long.class)
                .single();
        assertThat(a).isLessThan(b);
        send(post(ROOT + "/admin/heroes/import/preview"),
                Map.of("code", "shared-hero", "rulesetId", ruleset, "contextId", earlier, "mode", "BASELINE", "locale",
                        "vi-VN", "values", Map.of("name", "Shared hero", "roles", List.of("WARRIOR")), "policies",
                        Map.of()),
                200);
    }

    @Test
    void baselineDoesNotInventHistoryAndHistoricalImportDoesNotReplaceCurrentSnapshot() throws Exception {
        seedImportSeason();
        var current = send(post(ROOT + "/admin/heroes"), Map.of("code", "observed", "name", "Observed",
                "initialLocale", "vi-VN", "rulesetId", ruleset, "releaseId", releaseId(variant)), 201);
        UUID hero = uuid(current, "heroId"), currentId = id(current);
        current = complete(hero, currentId, current);
        send(post(path(hero, currentId) + "/publish"), Map.of("expectedVersion", number(current, "version")), 200);
        assertThat(current).containsEntry("cause", "DATA_BASELINE");
        mvc.perform(get(ROOT + "/heroes/" + hero + "/changes")).andExpect(jsonPath("$.items.length()").value(0));
        UUID oldPatch = id(send(post(ROOT + "/admin/patches"), Map.of("code", "historical", "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Old", "summary", ""))), 201));
        UUID oldVariant = id(send(post(ROOT + "/admin/patches/" + oldPatch + "/variants"), Map.of("rulesetId", ruleset,
                "variantCode", "OLD", "rulesetOrdinal", 1, "beforeVariantId", variant), 201));
        assertThat(contexts.variant(variant).rulesetOrdinal()).isEqualTo(2);
        send(post(ROOT + "/admin/patch-variants/" + oldVariant + "/publish"), null, 204);
        release(oldVariant, VN, "2026-01-01T12:00:00Z", 201);
        clock.set(Instant.parse("2026-01-01T18:00:00Z"));
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(status().isNotFound());
        clock.set(Instant.parse("2026-10-15T00:00:00Z"));
        Map<String, Object> input = new HashMap<>(Map.of("code", "observed", "rulesetId", ruleset,
                "releaseId", releaseId(oldVariant), "mode", "PATCH_UPDATE", "locale", "vi-VN",
                "values", Map.of("name", "Historical", "roles", List.of("ASSASSIN")), "policies", Map.of()));
        var missing = send(post(ROOT + "/admin/heroes/import/preview"), input, 200);
        assertThat(missing).containsEntry("classification", "INSUFFICIENT_DATA").containsEntry("canApply", false);
        assertThat(((Map<?, ?>) missing.get("before")).get("name")).isNull();
        send(post(ROOT + "/admin/heroes/import/apply"), input, 422);
        input.put("mode", "BASELINE");
        var plan = send(post(ROOT + "/admin/heroes/import/preview"), input, 200);
        assertThat(plan.get("revisionId")).isNull();
        var imported = send(post(ROOT + "/admin/heroes/import/apply"), input, 200);
        UUID oldRevision = uuid(imported, "revisionId");
        var read = send(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + oldRevision), null, 200);
        var draft = complete(hero, oldRevision, (Map<String, Object>) read.get("revision"));
        send(post(path(hero, oldRevision) + "/publish"), Map.of("expectedVersion", number(draft, "version")), 200);
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(jsonPath("$.revisionId").value(currentId.toString()));
        mvc.perform(get(ROOT + "/heroes/" + hero + "/changes")).andExpect(jsonPath("$.items.length()").value(0));
        input.put("mode", "CORRECTION");
        input.put("values", Map.of("summary", "Correct old text"));
        var correction = send(post(ROOT + "/admin/heroes/import/preview"), input, 200);
        assertThat(correction.get("revisionId")).isEqualTo(oldRevision.toString());
        input.put("expectedRevisionId", correction.get("revisionId"));
        input.put("expectedVersion", correction.get("version"));
        var corrected = send(post(ROOT + "/admin/heroes/import/apply"), input, 200);
        assertThat(corrected.get("sourcePatchVariantId")).isEqualTo(oldVariant.toString());
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(jsonPath("$.revisionId").value(currentId.toString()));
    }

    private void seedImportSeason() throws Exception {
        if (jdbc.sql("SELECT count(*) FROM patch.ranked_season").query(Long.class).single() > 0) {
            return;
        }
        var season = send(post(ROOT + "/admin/seasons"), Map.of("code", "test-season", "displayName", "S1 2026"), 201);
        send(post(ROOT + "/admin/seasons/" + season.get("id") + "/schedules"), Map.of("regionId", VN,
                "startsAt", "2026-01-01T00:00:00Z", "endsAt", "2027-01-01T00:00:00Z"), 201);
    }

    private UUID seasonId() {
        return jdbc.sql("SELECT id FROM patch.ranked_season WHERE code='test-season'").query(UUID.class).single();
    }

    @Test
    void futurePatchImportUsesEarlierSnapshotAndWaitsForRollout() throws Exception {
        var baseline = create();
        UUID hero = uuid(baseline, "heroId"), baselineId = id(baseline);
        baseline = complete(hero, baselineId, baseline);
        send(post(path(hero, baselineId) + "/publish"), Map.of("expectedVersion", number(baseline, "version")), 200);
        UUID futurePatch = id(send(post(ROOT + "/admin/patches"), Map.of("code", "future", "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Future", "summary", ""))), 201));
        UUID futureVariant = id(send(post(ROOT + "/admin/patches/" + futurePatch + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "FUTURE", "rulesetOrdinal", 2), 201));
        send(post(ROOT + "/admin/patch-variants/" + futureVariant + "/publish"), null, 204);
        release(futureVariant, VN, "2026-12-01T00:00:00Z", 201);
        Map<String, Object> input = new HashMap<>(Map.of("code", "nakroth", "rulesetId", ruleset,
                "releaseId", releaseId(futureVariant), "mode", "PATCH_UPDATE", "locale", "vi-VN",
                "values", Map.of("summary", "Future observation"), "policies", Map.of("summary", "OVERWRITE")));
        var plan = send(post(ROOT + "/admin/heroes/import/preview"), input, 200);
        assertThat(plan).containsEntry("classification", "CHANGED").containsEntry("canApply", true);
        assertThat(plan.get("revisionId")).isEqualTo(baselineId.toString());
        input.put("expectedRevisionId", plan.get("revisionId"));
        input.put("expectedVersion", plan.get("version"));
        var applied = send(post(ROOT + "/admin/heroes/import/apply"), input, 200);
        UUID futureRevision = uuid(applied, "revisionId");
        var read = send(get(ROOT + "/admin/heroes/" + hero + "/revisions/" + futureRevision), null, 200);
        assertThat((Map<String, Object>) read.get("revision")).containsEntry("cause", "GAME_PATCH")
                .containsEntry("effectiveFromPatchVariantId", futureVariant.toString());
        send(post(path(hero, futureRevision) + "/publish"), Map.of("expectedVersion", applied.get("version")), 200);
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(jsonPath("$.revisionId").value(baselineId.toString()));
        clock.set(Instant.parse("2026-12-02T00:00:00Z"));
        mvc.perform(get(ROOT + "/heroes/" + hero)).andExpect(jsonPath("$.revisionId").value(futureRevision.toString()));
        mvc.perform(get(ROOT + "/heroes/" + hero + "/changes")).andExpect(jsonPath("$.items.length()").value(0));
        input.remove("releaseId");
        send(post(ROOT + "/admin/heroes/import/preview"), input, 400);
        send(post(ROOT + "/admin/heroes"), Map.of("code", "missing-context", "name", "No patch",
                "initialLocale", "vi-VN", "rulesetId", ruleset), 400);
    }

    @Test
    void dateOnlyReleaseRetainsPrecisionAndRequiresExplicitConfirmation() throws Exception {
        var season = send(post(ROOT + "/admin/seasons"), Map.of("code", "date-season", "displayName", "Date season"),
                201);
        UUID v = id(send(post(ROOT + "/admin/season-patches"),
                Map.of("seasonId", season.get("id"), "rulesetId", ruleset,
                        "patch", Map.of("code", "date-patch", "translations",
                                List.of(Map.of("locale", "vi-VN", "title", "Date patch", "summary", "")))),
                201));
        send(post(ROOT + "/admin/patch-variants/" + v + "/publish"), null, 204);
        send(post(ROOT + "/admin/patch-variants/" + v + "/releases"),
                Map.of("regionId", VN, "effectiveAt", "2026-10-16T02:00:00Z", "effectiveOn", "2026-10-16"), 422);
        UUID rel = id(send(post(ROOT + "/admin/patch-variants/" + v + "/releases"),
                Map.of("regionId", VN, "effectiveOn", "2026-10-16"), 201));
        var scheduleEndpoint = ROOT + "/admin/seasons/" + season.get("id") + "/schedules";
        var initialSchedule = send(post(scheduleEndpoint), Map.of("regionId", VN, "startsOn", "2026-10-01"), 201);
        send(get(ROOT + "/admin/publication-overview"), null, 200);
        assertThat(jdbc.sql("SELECT ends_at FROM patch.season_schedule WHERE id=?")
                .param(id(initialSchedule)).query().singleRow().get("ends_at")).isNull();
        var completedSchedule = send(post(scheduleEndpoint),
                Map.of("regionId", VN, "startsOn", "2026-10-01", "endsOn", "2026-10-31"), 201);
        assertThat(id(completedSchedule)).isEqualTo(id(initialSchedule));
        var row = jdbc.sql("SELECT effective_at,effective_on,status FROM patch.patch_release WHERE id=?").param(rel)
                .query().singleRow();
        assertThat(row.get("effective_at")).isNull();
        assertThat(row.get("status")).isEqualTo("DRAFT");
        assertThat(contexts.resolve("VN", clock.instant()).patchVariantId()).isEqualTo(variant);
        mvc.perform(post(ROOT + "/admin/patch-releases/" + rel + "/confirm")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isForbidden());
        send(post(ROOT + "/admin/patch-releases/" + rel + "/confirm"), null, 422);
        clock.set(Instant.parse("2026-10-16T02:00:00Z"));
        send(post(ROOT + "/admin/patch-releases/" + rel + "/confirm"), null, 204);
        send(post(ROOT + "/admin/patch-releases/" + rel + "/confirm"), null, 204);
        assertThat(contexts.resolve("VN", clock.instant()).patchVariantId()).isEqualTo(v);
        var overview = send(get(ROOT + "/admin/publication-overview"), null, 200);
        var release = ((List<Map<String, Object>>) overview.get("releases")).stream()
                .filter(r -> rel.toString().equals(r.get("id"))).findFirst().orElseThrow();
        assertThat(release).containsEntry("effectiveOn", "2026-10-16").containsEntry("effectiveAt", null)
                .containsEntry("confirmedAt", "2026-10-16T02:00:00Z").containsEntry("phase", "CURRENT");
        var schedule = ((List<Map<String, Object>>) overview.get("seasonSchedules")).getFirst();
        assertThat(schedule).containsEntry("startsOn", "2026-10-01").containsEntry("endsOn", "2026-10-31")
                .containsEntry("startsAt", null).containsEntry("endsAt", null);
    }

    private UUID releaseId(UUID variantId) {
        return jdbc.sql("SELECT id FROM patch.patch_release WHERE patch_variant_id=? AND region_id=?")
                .params(variantId, VN).query(UUID.class).single();
    }

    private void assign(UUID region, UUID ruleset, String from, String to, int status) throws Exception {
        Map<String, Object> body = new HashMap<>();
        body.put("rulesetId", ruleset);
        body.put("validFrom", from);
        if (to != null) {
            body.put("validTo", to);
        }
        send(post(ROOT + "/admin/regions/" + region + "/ruleset-assignments"), body, status);
    }

    private void release(UUID variant, UUID region, String at, int status) throws Exception {
        send(post(ROOT + "/admin/patch-variants/" + variant + "/releases"),
                Map.of("regionId", region, "effectiveAt", at), status);
    }

    @Test
    void createsRegionsWithPermissionValidationAndLockedState() throws Exception {
        var body = new HashMap<String, Object>();
        body.put("code", "TEST-REGION");
        body.put("displayName", "Test market");
        body.put("productName", "Arena of Valor");
        body.put("defaultLocale", "en-US");
        body.put("timezone", "UTC");
        body.put("available", false);
        mvc.perform(post(ROOT + "/admin/regions")
                .with(jwt().authorities(new SimpleGrantedAuthority("hero:write")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isForbidden());
        var created = send(post(ROOT + "/admin/regions"), body, 201);
        assertThat(jdbc.sql("SELECT lifecycle_state FROM patch.region WHERE id=:id")
                .param("id", id(created)).query(String.class).single()).isEqualTo("LOCKED");
        mvc.perform(get(ROOT + "/regions/TEST-REGION")).andExpect(status().isUnprocessableEntity());
        send(post(ROOT + "/admin/regions"), body, 409);
        body.put("code", "TEST-ACTIVE");
        body.put("available", true);
        send(post(ROOT + "/admin/regions"), body, 201);
        mvc.perform(get(ROOT + "/regions/TEST-ACTIVE")).andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(true));
        body.put("code", "TEST-INVALID");
        body.put("timezone", "Invalid/Zone");
        send(post(ROOT + "/admin/regions"), body, 422);
    }

    @Test
    void durableImportsResumeIdempotentlyAndIsolateFailedRows() throws Exception {
        seedImportSeason();
        var good = new HashMap<String, Object>(Map.of("code", "queued-hero", "rulesetId", ruleset,
                "releaseId", releaseId(variant), "mode", "BASELINE", "locale", "vi-VN",
                "values", Map.of("name", "Queued hero", "roles", List.of("ASSASSIN")), "policies", Map.of()));
        var bad = new HashMap<>(good);
        bad.put("code", "broken-hero");
        bad.put("values", Map.of("name", "Broken", "roles", List.of("INVALID_ROLE")));
        var last = new HashMap<>(good);
        last.put("code", "last-hero");
        var jobId = UUID.randomUUID();
        var body = Map.of("id", jobId, "rows", List.of(good, bad, last));
        var endpoint = ROOT + "/admin/heroes/import/jobs";
        send(post(endpoint), body, 202);
        assertThat(send(put(endpoint + "/" + jobId + "/notification-dismissal"), null, 409))
                .containsEntry("code", "HERO_IMPORT_JOB_CONFLICT");
        send(post(endpoint), body, 202);
        assertThat(importJobs.pending()).hasSize(1);
        mvc.perform(get(endpoint + "/" + jobId).with(jwt().jwt(t -> t.subject("other"))
                .authorities(new SimpleGrantedAuthority("hero:write"), new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isNotFound());
        mvc.perform(get(endpoint).with(jwt().jwt(t -> t.subject("other"))
                .authorities(new SimpleGrantedAuthority("hero:write"), new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(jsonPath("$.length()").value(0));
        var first = importJobs.pending().getFirst();
        importJobs.execute(first);
        importJobs.execute(first);
        assertThat(send(get(endpoint + "/" + jobId), null, 200)).containsEntry("completed", 1);
        var remaining = importJobs.pending().getFirst();
        assertThatThrownBy(() -> importJobs.execute(remaining)).isInstanceOf(RuntimeException.class);
        assertThat(jdbc.sql("SELECT count(*) FROM hero.hero WHERE code='broken-hero'").query(Long.class).single())
                .isZero();
        var worker = new HeroImportWorker(importJobs);
        worker.tick();
        worker.tick();
        assertThat(send(get(endpoint + "/" + jobId), null, 200))
                .containsEntry("completed", 3).containsEntry("status", "COMPLETED_WITH_ERRORS");
        String dismissal = endpoint + "/" + jobId + "/notification-dismissal";
        mvc.perform(put(dismissal)).andExpect(status().isUnauthorized());
        mvc.perform(put(dismissal).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isForbidden());
        for (String[] owner : List.of(new String[] {"https://test.example/issuer", "other"},
                new String[] {"https://other.example/issuer", "editor"})) {
            mvc.perform(put(dismissal).with(jwt().jwt(t -> t.issuer(owner[0]).subject(owner[1]))
                    .authorities(new SimpleGrantedAuthority("hero:write"), new SimpleGrantedAuthority("catalog:read"))))
                    .andExpect(status().isNotFound());
        }
        send(put(endpoint + "/" + UUID.randomUUID() + "/notification-dismissal"), null, 404);
        var dismissed = send(put(dismissal), null, 200);
        assertThat(dismissed).containsEntry("notificationDismissed", true);
        assertThat(send(put(dismissal), null, 200)).isEqualTo(dismissed);
        assertThat(send(get(endpoint + "/" + jobId), null, 200))
                .containsEntry("notificationDismissed", true).containsEntry("completed", 3);
        mvc.perform(get(endpoint).with(jwt().jwt(t -> t.issuer("https://test.example/issuer").subject("editor"))
                .authorities(new SimpleGrantedAuthority("hero:write"), new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(jsonPath("$[0].notificationDismissed").value(true))
                .andExpect(jsonPath("$[0].results.length()").value(3));
        UUID newJobId = UUID.randomUUID();
        assertThat(send(post(endpoint), Map.of("id", newJobId, "rows", List.of(last)), 202))
                .containsEntry("notificationDismissed", false).containsEntry("status", "RUNNING");
        importJobs.failed(importJobs.pending().getFirst(), "TEST_FAILURE", "Test fixture failure");
        send(put(endpoint + "/" + newJobId + "/notification-dismissal"), null, 200);
        send(post(endpoint), body, 202);
        assertThat(importJobs.pending()).isEmpty();
        assertThat(jdbc.sql("SELECT created_by_subject FROM hero.hero WHERE code='queued-hero'").query(String.class)
                .single()).isEqualTo("editor");
        send(post(endpoint), Map.of("id", jobId, "rows", List.of(good)), 409);
        mvc.perform(post(endpoint).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void importsMappedSkillsAndSkinsWithCompletedMediaAssets() throws Exception {
        seedImportSeason();
        var fields = send(get(ROOT + "/admin/heroes/import/relation-fields"), null, 200);
        assertThat(fields).containsKeys("skills", "skins");
        var input = new HashMap<String, Object>(Map.of("code", "related-hero", "rulesetId", ruleset,
                "releaseId", releaseId(variant), "mode", "BASELINE", "locale", "vi-VN", "policies", Map.of(),
                "values", Map.of("name", "Related", "roles", List.of("ASSASSIN"),
                        "skills", List.of(Map.of("skillKey", "skill-1", "kind", "ACTIVE", "displayOrder", 1,
                                "iconAssetId", assets.get(MediaSemanticType.HERO_SKILL_ICON), "effects", List.of(),
                                "translations",
                                List.of(Map.of("locale", "vi-VN", "name", "Skill", "description", "Description")))),
                        "skins", List.of(Map.of("skinKey", "skin-1", "displayOrder", 0,
                                "artAssetId", assets.get(MediaSemanticType.HERO_SKIN_ART),
                                "translations", List.of(Map.of("locale", "vi-VN", "name", "Skin")))))));
        send(post(ROOT + "/admin/heroes/import/preview"), input, 200);
        var applied = send(post(ROOT + "/admin/heroes/import/apply"), input, 200);
        var after = (Map<?, ?>) applied.get("after");
        assertThat(((List<?>) after.get("skills"))).hasSize(1);
        assertThat(((List<?>) after.get("skins"))).hasSize(1);
        assertThat(((Map<?, ?>) ((List<?>) after.get("skills")).getFirst()).get("iconAssetId"))
                .isEqualTo(assets.get(MediaSemanticType.HERO_SKILL_ICON).toString());
    }

    @Test
    void uploadSessionsPersistCheckpointsAndRejectOtherOwnersAndStaleUpdates() throws Exception {
        String endpoint = ROOT + "/admin/heroes/import/upload-sessions/" + UUID.randomUUID();
        var state = new HashMap<String, Object>(Map.of("schemaVersion", 1, "label", "heroes.json", "entries",
                List.of(Map.of("code", "airi")), "images", Map.of()));
        var initial = Map.of("version", -1, "state", state);
        var created = send(put(endpoint), initial, 200);
        assertThat(number(created, "version")).isZero();
        send(put(endpoint), initial, 200);
        state.put("label", "saved");
        var saved = send(put(endpoint), Map.of("version", 0, "state", state),
                200);
        assertThat(number(saved, "version")).isEqualTo(1);
        state.put("label", "stale");
        send(put(endpoint), Map.of("version", 0, "state", state), 409);
        send(put(endpoint), Map.of("version", 1, "state", Map.of("label", "invalid")), 422);
        mvc.perform(put(endpoint).with(jwt().jwt(t -> t.subject("other"))
                .authorities(new SimpleGrantedAuthority("catalog:read"), new SimpleGrantedAuthority("hero:write")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(initial)))
                .andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/admin/heroes/import/upload-sessions")
                .with(jwt().jwt(t -> t.subject("other"))
                        .authorities(new SimpleGrantedAuthority("catalog:read"),
                                new SimpleGrantedAuthority("hero:write"))))
                .andExpect(status().isOk()).andExpect(content().json("[]"));
        mvc.perform(put(endpoint).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(initial)))
                .andExpect(status().isForbidden());
        send(delete(endpoint), null, 200);
        send(put(endpoint), Map.of("version", 1, "state", state), 404);
    }

    private Map<String, Object> send(MockHttpServletRequestBuilder request, Object body, int status) throws Exception {
        request.with(jwt().jwt(t -> t.issuer("https://test.example/issuer").subject("editor")).authorities(
                new SimpleGrantedAuthority("catalog:read"), new SimpleGrantedAuthority("hero:write"),
                new SimpleGrantedAuthority("hero:publish"), new SimpleGrantedAuthority("patch:write"),
                new SimpleGrantedAuthority("patch:publish"), new SimpleGrantedAuthority("region:admin")));
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        var response = mvc.perform(request).andExpect(status().is(status)).andReturn().getResponse();
        return response.getContentAsString().isEmpty()
                ? Map.of()
                : json.readValue(response.getContentAsString(), Map.class);
    }

    private static UUID id(Map<String, Object> row) {
        return uuid(row, "id");
    }

    private static UUID uuid(Map<String, Object> row, String key) {
        return UUID.fromString((String) row.get(key));
    }

    private static long number(Map<String, Object> row, String key) {
        return ((Number) row.get(key)).longValue();
    }

    private static String path(UUID hero, UUID draft) {
        return ROOT + "/admin/heroes/" + hero + "/drafts/" + draft;
    }
}
