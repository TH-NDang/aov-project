package com.wikiaov.query.internal.web;

import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.ROOT;
import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.heroId;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.MutableClock;
import com.wikiaov.MutableClockConfiguration;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.hero.internal.web.HeroAuthoringFixture;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.annotation.DirtiesContext.ClassMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

/** The public slug index: every catalog's public slugs in one cacheable answer. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, MutableClockConfiguration.class, SlugIndexIntegrationTest.Beans.class})
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class SlugIndexIntegrationTest {
    private static final String SLUGS = ROOT + "/slugs";

    @TestConfiguration
    static class Beans {
        /** Stand-ins for entries of the other catalogs, which this test does not publish: one item and one term. */
        @Bean
        PublicSlugSource otherCatalogs() {
            return () -> List.of(
                    new PublicSlugs.Entry(PublicSlugs.TERM, null, "cooldown", Map.of("vi-VN", "hoi-chieu"), Map.of(),
                            List.of()),
                    new PublicSlugs.Entry(PublicSlugs.ITEM, UUID.fromString("00000000-0000-0000-0000-00000000a11e"),
                            "aegis", Map.of("en-US", "aegis"), Map.of(), List.of()));
        }
    }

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
    void listsEveryPublishedHeroThatIsNotAFormNextToTheOtherCatalogsSortedByKindThenCode() throws Exception {
        UUID wukong = heroes.published("wukong", "Ngộ Không");
        jdbc.sql("INSERT INTO hero.hero_code_alias (legacy_code, hero_id) VALUES ('ngo-khong-cu', ?)").param(wukong)
                .update();
        var holderDraft = heroes.holderDraft("flowborn", "Flowborn");
        var formDraft = heroes.draft("flowborn-ad", "Flowborn Xạ thủ");
        heroes.holdForms(heroId(holderDraft), heroId(formDraft));
        heroes.publish(formDraft);
        heroes.publish(holderDraft);
        heroes.draft("airi", "Airi");

        var entries = entries(read());

        // Other catalogs may hold rows of earlier tests, so only the heroes are listed exactly.
        assertThat(entries).extracting(entry -> entry.get("kind"), entry -> entry.get("code"))
                .containsSubsequence(tuple("hero", "flowborn"), tuple("hero", "wukong"), tuple("item", "aegis"),
                        tuple("term", "cooldown"))
                .filteredOn(kindAndCode -> kindAndCode.toList().getFirst().equals("hero"))
                .containsExactly(tuple("hero", "flowborn"), tuple("hero", "wukong"));
        assertThat(entries).isSortedAccordingTo(Comparator.comparing((Map<String, Object> entry) -> (String) entry
                .get("kind")).thenComparing(entry -> (String) entry.get("code")));
        assertThat(entry(entries, "hero", "wukong")).containsEntry("id", wukong.toString())
                .containsEntry("slugs", Map.of("en-US", "wukong", "vi-VN", "ngo-khong"))
                .containsEntry("retired", Map.of()).containsEntry("aliases", List.of("ngo-khong-cu"));
        assertThat(entry(entries, "term", "cooldown").get("id")).isNull();
    }

    @Test
    void aHeroOnlyAScheduledPatchPublishesIsListedOnceItsReleaseComesDue() throws Exception {
        UUID later = heroes.scheduledRelease("slug-patch-2", Instant.parse("2026-10-20T00:00:00Z"));
        heroes.publish(heroes.draft("diaochan", "Điêu Thuyền", later));

        assertThat(entries(read())).extracting(entry -> entry.get("code")).doesNotContain("diaochan");

        clock.set(Instant.parse("2026-10-21T00:00:00Z"));

        assertThat(entry(entries(read()), "hero", "diaochan")).containsEntry("slugs",
                Map.of("en-US", "diaochan", "vi-VN", "dieu-thuyen"));
    }

    @Test
    void anAnswerCarriesAnEntityTagAndTheSameTagIsAnsweredWithNotModified() throws Exception {
        heroes.published("wukong", "Ngộ Không");

        String tag = mvc.perform(get(SLUGS)).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", Matchers.containsString("max-age=60")))
                .andExpect(header().string("Cache-Control", Matchers.containsString("must-revalidate")))
                .andReturn().getResponse().getHeader("ETag");

        assertThat(tag).isNotBlank();
        mvc.perform(get(SLUGS).header("If-None-Match", tag)).andExpect(status().isNotModified())
                .andExpect(header().string("ETag", tag));
    }

    @Test
    void anEditorsNewSlugIsListedAtOnceWithTheOldOneRetired() throws Exception {
        UUID wukong = heroes.published("wukong", "Ngộ Không");
        String before = mvc.perform(get(SLUGS)).andReturn().getResponse().getHeader("ETag");

        heroes.send(put(ROOT + "/admin/heroes/" + wukong + "/slugs/vi-VN"), Map.of("slug", "ton-ngo-khong"), 200);

        var answer = mvc.perform(get(SLUGS).header("If-None-Match", before)).andExpect(status().isOk()).andReturn()
                .getResponse();
        var hero = entry(entries(json.readValue(answer.getContentAsString(), Map.class)), "hero", "wukong");
        assertThat(answer.getHeader("ETag")).isNotEqualTo(before);
        assertThat(hero).containsEntry("slugs", Map.of("en-US", "wukong", "vi-VN", "ton-ngo-khong"))
                .containsEntry("retired", Map.of("vi-VN", List.of("ngo-khong")));
    }

    @Test
    void anUnknownQueryParameterIsRefused() throws Exception {
        mvc.perform(get(SLUGS).param("kind", "hero")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"));
    }

    private Map<String, Object> read() throws Exception {
        return json.readValue(mvc.perform(get(SLUGS)).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString(), Map.class);
    }

    private static List<Map<String, Object>> entries(Map<String, Object> index) {
        return (List<Map<String, Object>>) index.get("entries");
    }

    private static Map<String, Object> entry(List<Map<String, Object>> entries, String kind, String code) {
        return entries.stream().filter(entry -> entry.get("kind").equals(kind) && entry.get("code").equals(code))
                .findFirst().orElseThrow(() -> new AssertionError("No entry for " + kind + " " + code));
    }
}
