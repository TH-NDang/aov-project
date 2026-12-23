package com.wikiaov.hero.internal.web;

import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.ROOT;
import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.heroId;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.MutableClock;
import com.wikiaov.MutableClockConfiguration;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.media.MediaAssets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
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

/** The list Admin fills in skins from: every published skin with its names, badge and picture. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, MutableClockConfiguration.class})
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class SkinSheetIntegrationTest {
    private static final String SHEET = ROOT + "/admin/skins";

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
    void listsTheSkinsOfPublishedHeroesByHeroThenInTheOrderOfTheHerosPage() throws Exception {
        heroes.publish(skins(heroes.draft("wukong", "Ngộ Không"), "wukong-hoa-qua-son-1"));
        heroes.publish(skins(heroes.draft("airi", "Airi"), "airi-kiem-si-1", "airi-bach-kiemono-1"));
        skins(heroes.draft("diaochan", "Điêu Thuyền"), "diaochan-dam-cuoi-1");

        assertThat(rows()).extracting(row -> row.get("skinKey")).containsExactly("airi-kiem-si-1",
                "airi-bach-kiemono-1", "wukong-hoa-qua-son-1");
    }

    @Test
    void aSkinCarriesItsNameInEveryLanguageItIsWrittenIn() throws Exception {
        var draft = heroes.draft("airi", "Airi");
        draft = save(draft, List.of(Map.of("skinKey", "airi-kiem-si-1", "displayOrder", 1, "translations",
                List.of(Map.of("locale", "vi-VN", "name", "Kiếm sĩ"),
                        Map.of("locale", "en-US", "name", "Swordsman")))));
        heroes.publish(draft);

        assertThat(rows().getFirst()).containsEntry("heroId", heroId(draft).toString()).containsEntry("names", List.of(
                Map.of("locale", "en-US", "name", "Swordsman"), Map.of("locale", "vi-VN", "name", "Kiếm sĩ")));
    }

    @Test
    void theFirstLookOfAHeroIsNotASkin() throws Exception {
        heroes.publish(skins(heroes.draft("airi", "Airi"), "airi-mac-dinh-1", "airi-kiem-si-1"));

        assertThat(rows()).extracting(row -> row.get("skinKey")).containsExactly("airi-kiem-si-1");
    }

    @Test
    void aReaderWithoutCatalogReadIsRefused() throws Exception {
        mvc.perform(get(SHEET)).andExpect(status().isUnauthorized());
    }

    @Test
    void anUnknownQueryParameterIsRefused() throws Exception {
        heroes.send(get(SHEET).param("page", "0"), null, 400);
    }

    private List<Map<String, Object>> rows() throws Exception {
        return (List<Map<String, Object>>) heroes.send(get(SHEET), null, 200).get("skins");
    }

    /** Replaces the skins of a draft with one named skin per key, in the given order. */
    private Map<String, Object> skins(Map<String, Object> draft, String... keys) throws Exception {
        var skins = new ArrayList<Map<String, Object>>();
        for (var key : keys) {
            skins.add(Map.of("skinKey", key, "displayOrder", skins.size() + 1, "translations",
                    List.of(Map.of("locale", "vi-VN", "name", key))));
        }
        return save(draft, skins);
    }

    private Map<String, Object> save(Map<String, Object> draft, List<Map<String, Object>> skins) throws Exception {
        return heroes.send(put(ROOT + "/admin/heroes/" + heroId(draft) + "/drafts/" + draft.get("id") + "/skins"),
                Map.of("expectedDraftVersion", draft.get("version"), "skins", skins), 200);
    }
}
