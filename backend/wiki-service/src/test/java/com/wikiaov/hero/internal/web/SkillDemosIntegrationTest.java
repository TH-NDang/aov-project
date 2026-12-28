package com.wikiaov.hero.internal.web;

import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.ROOT;
import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.heroId;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.anonymous;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.MutableClock;
import com.wikiaov.MutableClockConfiguration;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageProvider;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.annotation.DirtiesContext.ClassMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

/** The clips that show a hero's abilities (ADR-095). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, MutableClockConfiguration.class})
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class SkillDemosIntegrationTest {
    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    MutableClock clock;
    @Autowired
    List<MediaUsageProvider> usages;
    @MockitoBean
    MediaAssets media;
    private HeroAuthoringFixture heroes;
    private UUID video;
    private UUID still;

    @BeforeEach
    void prepare() throws Exception {
        heroes = new HeroAuthoringFixture(mvc, json, jdbc, media, clock);
        heroes.prepare();
        video = asset(MediaSemanticType.SKILL_DEMO, "video/mp4");
        still = asset(MediaSemanticType.SKILL_DEMO, "image/webp");
    }

    @Test
    void readersSeeTheClipsOfAHeroInTheOrderTheyPlay() throws Exception {
        UUID murad = heroes.published("murad", "Murad");
        assertThat(shown(murad)).isEmpty();

        heroes.send(put(path(murad, "combo")), body(null, 1), 200);
        heroes.send(put(path(murad, "skill-1-1")), body("skill-1-1", 0), 200);

        var items = shown(murad);
        assertThat(items).extracting(item -> item.get("key")).containsExactly("skill-1-1", "combo");
        assertThat(items).extracting(item -> item.get("skillKey")).containsExactly("skill-1-1", null);
        assertThat(items.getFirst()).containsEntry("durationSeconds", 9.5).containsEntry("cases", cases())
                .extractingByKey("video").isInstanceOfSatisfying(Map.class,
                        file -> assertThat(file).containsEntry("assetId", video.toString()));
    }

    @Test
    void anEditorChangesAndRemovesAClipOnlyFromTheVersionTheyRead() throws Exception {
        UUID murad = heroes.published("murad", "Murad");
        String path = path(murad, "skill-1-1");
        var saved = heroes.send(put(path), body("skill-1-1", 0), 200);

        assertThat(heroes.send(put(path), body("skill-1-1", 0), 409)).containsEntry("code", "HERO_SKILL_DEMO_CONFLICT");
        var changed = heroes.send(put(path), with(body("skill-1-1", 3), "expectedVersion", saved.get("version")), 200);
        assertThat(changed).containsEntry("position", 3);
        assertThat((List<Map<String, Object>>) heroes.send(get(path(murad, "")), null, 200).get("items"))
                .containsExactly(changed);

        heroes.send(delete(path).param("expectedVersion", saved.get("version").toString()), null, 409);
        heroes.send(delete(path).param("expectedVersion", changed.get("version").toString()), null, 204);
        assertThat(shown(murad)).isEmpty();
        assertThat(heroes.send(delete(path).param("expectedVersion", "0"), null, 404))
                .containsEntry("code", "HERO_SKILL_DEMO_NOT_FOUND");
    }

    @Test
    void aClipNeedsItsTwoFilesAndSituationsInOrder() throws Exception {
        UUID murad = heroes.published("murad", "Murad");
        String path = path(murad, "skill-1-1");

        for (var wrong : List.of(with(body(null, 0), "videoAssetId", still), with(body(null, 0), "stillAssetId", video),
                with(body(null, 0), "stillAssetId", asset(MediaSemanticType.TERM_CLIP, "image/webp")),
                with(body(null, 0), "videoAssetId", UUID.randomUUID()))) {
            assertThat(heroes.send(put(path), wrong, 422)).containsEntry("code", "HERO_INVALID_MEDIA");
        }
        assertThat(heroes.send(put(path), with(body(null, 0), "durationSeconds", 4), 422))
                .containsEntry("code", "HERO_INVALID_CONTENT");
        assertThat(heroes.send(put(path(murad, "Combo_1")), body(null, 0), 422))
                .containsEntry("code", "HERO_INVALID_CONTENT");
        heroes.send(put(path), with(body(null, 0), "cases", List.of()), 400);
        assertThat(heroes.send(put(path(UUID.randomUUID(), "combo")), body(null, 0), 404))
                .containsEntry("code", "HERO_NOT_FOUND");
        assertThat(shown(murad)).isEmpty();
    }

    @Test
    void aClipWhoseFileIsGoneIsLeftOutForReadersAndStaysForEditors() throws Exception {
        UUID murad = heroes.published("murad", "Murad");
        heroes.send(put(path(murad, "combo")), body(null, 0), 200);

        when(media.find(video)).thenReturn(Optional.empty());

        assertThat(shown(murad)).isEmpty();
        assertThat((List<?>) heroes.send(get(path(murad, "")), null, 200).get("items")).hasSize(1);
    }

    @Test
    void aHeroNotPublishedYetKeepsItsClipsFromReaders() throws Exception {
        UUID oswin = heroId(heroes.draft("oswin", "Oswin"));

        heroes.send(put(path(oswin, "combo")), body(null, 0), 200);

        mvc.perform(get(ROOT + "/heroes/" + oswin + "/skill-demos").with(anonymous())).andExpect(status().isNotFound());
    }

    @Test
    void onlyAnEditorOfHeroesSetsAClip() throws Exception {
        UUID murad = heroes.published("murad", "Murad");

        mvc.perform(put(path(murad, "combo"))
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body(null, 0))))
                .andExpect(status().isForbidden());
    }

    @Test
    void theAnswerForReadersCarriesAnEntityTagAndRefusesUnknownParameters() throws Exception {
        String path = ROOT + "/heroes/" + heroes.published("murad", "Murad") + "/skill-demos";

        String tag = mvc.perform(get(path).with(anonymous())).andExpect(status().isOk())
                .andExpect(header().exists("ETag")).andReturn().getResponse().getHeader("ETag");

        mvc.perform(get(path).with(anonymous()).header("If-None-Match", tag)).andExpect(status().isNotModified());
        mvc.perform(get(path).param("region", "VN").with(anonymous())).andExpect(status().isBadRequest());
    }

    @Test
    void mediaKnowsBothFilesOfAClipAreInUse() throws Exception {
        UUID murad = heroes.published("murad", "Murad");
        heroes.send(put(path(murad, "combo")), body(null, 0), 200);

        assertThat(usages.stream().flatMap(provider -> provider.findUsages(video).stream()))
                .extracting(MediaUsage::ownerId, MediaUsage::propertyRole)
                .containsExactly(tuple(murad, "SKILL_DEMO:combo"));
        assertThat(usages.stream()
                .flatMap(provider -> provider.findAllUsages().getOrDefault(still, List.of()).stream()))
                .extracting(MediaUsage::propertyRole).containsExactly("SKILL_DEMO_STILL:combo");
    }

    private UUID asset(MediaSemanticType type, String mimeType) {
        UUID id = UUID.randomUUID();
        when(media.find(id)).thenReturn(Optional.of(new MediaAssetReference(id, type, MediaAssetState.ACTIVE,
                new MediaAssetReference.CurrentVersion(UUID.randomUUID(), mimeType, 1280, 720, "/media/" + id))));
        return id;
    }

    private Map<String, Object> body(@Nullable String skillKey, int position) {
        var body = new HashMap<String, Object>(Map.of("position", position, "durationSeconds", 9.5, "videoAssetId",
                video, "stillAssetId", still, "cases", cases()));
        return skillKey == null ? body : with(body, "skillKey", skillKey);
    }

    private static Map<String, Object> with(Map<String, Object> body, String key, Object value) {
        body.put(key, value);
        return body;
    }

    private static List<Map<String, Object>> cases() {
        return List.of(Map.of("at", 0, "names", words("Trúng địch"), "moments", List.of(), "slow", List.of()),
                Map.of("at", 4.5, "names", words("Qua tường"), "moments",
                        List.of(Map.of("at", 5, "until", 6.25, "x", 73.1, "y", 40, "texts", words("Lướt")),
                                Map.of("at", 7, "until", 8, "texts", words("Hồi máu"))),
                        "slow", List.of(Map.of("from", 5, "until", 7))));
    }

    private static List<Map<String, Object>> words(String vietnamese) {
        return List.of(Map.of("locale", "vi-VN", "text", vietnamese), Map.of("locale", "en-US", "text", "English"));
    }

    private List<Map<String, Object>> shown(UUID hero) throws Exception {
        return (List<Map<String, Object>>) heroes.send(get(ROOT + "/heroes/" + hero + "/skill-demos"), null, 200)
                .get("items");
    }

    private static String path(UUID hero, String key) {
        return ROOT + "/admin/heroes/" + hero + "/skill-demos" + (key.isEmpty() ? "" : "/" + key);
    }
}
