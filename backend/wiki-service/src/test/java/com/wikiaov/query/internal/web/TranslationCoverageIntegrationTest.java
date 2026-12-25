package com.wikiaov.query.internal.web;

import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.ROOT;
import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.heroId;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.MutableClock;
import com.wikiaov.MutableClockConfiguration;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.hero.internal.web.HeroAuthoringFixture;
import com.wikiaov.media.MediaAssets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.annotation.DirtiesContext.ClassMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

/** The translation coverage Admin reads: which locales each text of each public entry is written in. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, MutableClockConfiguration.class})
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class TranslationCoverageIntegrationTest {
    private static final String COVERAGE = ROOT + "/admin/translation-coverage";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    MutableClock clock;
    @MockitoBean
    MediaAssets media;
    private HeroAuthoringFixture heroes;

    @BeforeEach
    void prepare() throws Exception {
        heroes = new HeroAuthoringFixture(mvc, json, jdbc, media, clock);
        heroes.prepare();
    }

    @Test
    void listsTheProfileAndSkillsOfEveryPublishedHeroWithTheLocalesEachTextIsWrittenIn() throws Exception {
        UUID wukong = heroes.published("wukong", "Ngộ Không");
        var airi = heroes.draft("airi", "Airi");
        // A hero published in English has every skill in English too.
        airi = heroes.send(put(draftPath(airi) + "/skills"), inEnglishToo(airi), 200);
        airi = heroes.send(put(draftPath(airi) + "/profile"), Map.of("expectedDraftVersion", airi.get("version"),
                "translations", List.of(Map.of("locale", "vi-VN", "name", "Airi", "title", "Nữ kiếm sĩ"),
                        Map.of("locale", "en-US", "name", "Airi", "title", "Nữ kiếm sĩ")),
                "roles", List.of("WARRIOR"), "positions", List.of("TOP")), 200);
        heroes.publish(airi);
        heroes.draft("diaochan", "Điêu Thuyền");

        var coverage = read();
        var entries = (List<Map<String, Object>>) coverage.get("entries");

        assertThat((List<String>) coverage.get("locales")).startsWith("vi-VN", "en-US");
        assertThat(entries).filteredOn(entry -> "HERO_PROFILE".equals(entry.get("area")))
                .extracting(entry -> entry.get("ownerCode")).containsExactly("airi", "wukong");
        assertThat(entry(entries, "HERO_PROFILE", "wukong")).containsEntry("ownerId", wukong.toString())
                .containsEntry("name", "Ngộ Không").containsEntry("partKey", null)
                .containsEntry("fields", List.of(Map.of("key", "name", "source", "Ngộ Không", "written",
                        List.of("vi-VN"), "copied", List.of())));
        assertThat(entry(entries, "HERO_PROFILE", "airi")).containsEntry("fields", List.of(
                Map.of("key", "name", "source", "Airi", "written", List.of("vi-VN", "en-US"), "copied", List.of()),
                Map.of("key", "title", "source", "Nữ kiếm sĩ", "written", List.of("vi-VN"), "copied",
                        List.of("en-US"))));
        assertThat(entry(entries, "HERO_SKILL", "airi")).containsEntry("fields", List.of(
                Map.of("key", "name", "source", "Skill", "written", List.of("vi-VN", "en-US"), "copied", List.of()),
                Map.of("key", "description", "source", "Text", "written", List.of("vi-VN", "en-US"), "copied",
                        List.of())));
        assertThat(entry(entries, "HERO_SKILL", "wukong")).containsEntry("partKey", "skill-1-1")
                .containsEntry("name", "Skill").containsEntry("fields", List.of(
                        Map.of("key", "name", "source", "Skill", "written", List.of("vi-VN"), "copied", List.of()),
                        Map.of("key", "description", "source", "Text", "written", List.of("vi-VN"), "copied",
                                List.of())));
    }

    @Test
    void eachEntryNamesTheRevisionItWasReadFrom() throws Exception {
        UUID wukong = heroes.published("wukong", "Ngộ Không");

        assertThat(profileRevision("wukong")).isEqualTo(published(wukong).toString());
    }

    @Test
    void aPatchStillToComeIsReadOnceReadersHaveIt() throws Exception {
        var comes = Instant.parse("2026-11-01T00:00:00Z");
        UUID wukong = heroes.published("wukong", "Ngộ Không");
        UUID current = published(wukong);
        UUID later = jdbc.sql("SELECT patch_variant_id FROM patch.patch_release WHERE id=?")
                .param(heroes.scheduledRelease("later-patch", comes)).query(UUID.class).single();
        UUID ruleset = jdbc.sql("SELECT ruleset_id FROM hero.hero_revision WHERE id=?").param(current)
                .query(UUID.class).single();
        var draft = heroes.send(post(ROOT + "/admin/heroes/" + wukong + "/drafts"), Map.of("rulesetId", ruleset,
                "sourceRevisionId", current, "cause", "GAME_PATCH", "effectiveFromPatchVariantId", later), 201);
        heroes.publish(draft);

        assertThat(profileRevision("wukong")).isEqualTo(current.toString());
        clock.set(comes);
        assertThat(profileRevision("wukong")).isEqualTo(draft.get("id"));
    }

    @Test
    void aReaderWithoutCatalogReadIsRefused() throws Exception {
        mvc.perform(get(COVERAGE)).andExpect(status().isUnauthorized());
    }

    @Test
    void anUnknownQueryParameterIsRefused() throws Exception {
        heroes.send(get(COVERAGE).param("locale", "en-US"), null, 400);
    }

    private Map<String, Object> read() throws Exception {
        return heroes.send(get(COVERAGE), null, 200);
    }

    /** The revision the coverage read a hero's profile from. */
    private Object profileRevision(String code) throws Exception {
        return entry((List<Map<String, Object>>) read().get("entries"), "HERO_PROFILE", code).get("revisionId");
    }

    /** The only published revision of a hero. */
    private UUID published(UUID hero) {
        return jdbc.sql("SELECT id FROM hero.hero_revision WHERE hero_id=? AND state='PUBLISHED'").param(hero)
                .query(UUID.class).single();
    }

    /** The skills section of the draft as Admin reads it, each skill with an English name beside its Vietnamese. */
    private Map<String, Object> inEnglishToo(Map<String, Object> draft) throws Exception {
        var content = (Map<String, Object>) heroes.send(get(draftPath(draft)), null, 200).get("content");
        var section = new HashMap<>((Map<String, Object>) content.get("skills"));
        var skills = new ArrayList<Map<String, Object>>();
        for (var skill : (List<Map<String, Object>>) section.get("skills")) {
            var translations = new ArrayList<>((List<Map<String, Object>>) skill.get("translations"));
            var english = new HashMap<>(translations.getFirst());
            english.put("locale", "en-US");
            english.put("name", "Slash");
            translations.add(english);
            var copy = new HashMap<>(skill);
            copy.put("translations", translations);
            skills.add(copy);
        }
        section.put("skills", skills);
        section.put("expectedDraftVersion", draft.get("version"));
        return section;
    }

    private static String draftPath(Map<String, Object> draft) {
        return ROOT + "/admin/heroes/" + heroId(draft) + "/drafts/" + draft.get("id");
    }

    private static Map<String, Object> entry(List<Map<String, Object>> entries, String area, String ownerCode) {
        return entries.stream().filter(entry -> area.equals(entry.get("area")) && ownerCode.equals(entry.get(
                "ownerCode"))).findFirst().orElseThrow(() -> new AssertionError("No " + area + " for " + ownerCode));
    }
}
