package com.wikiaov.hero.internal.web;

import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.ROOT;
import static com.wikiaov.hero.internal.web.HeroAuthoringFixture.heroId;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.MutableClock;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.hero.internal.slug.application.HeroSlugs;
import com.wikiaov.media.MediaAssets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.annotation.DirtiesContext.ClassMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

/** Per-locale public slugs of heroes (V093): the fill after publication and at startup, and the editor's changes. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, DomainCoreIntegrationTest.Beans.class})
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class HeroSlugsIntegrationTest {
    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    MutableClock clock;
    @Autowired
    HeroSlugs heroSlugs;
    @MockitoBean
    MediaAssets media;
    private HeroAuthoringFixture heroes;

    @BeforeEach
    void prepare() throws Exception {
        heroes = new HeroAuthoringFixture(mvc, json, jdbc, media, clock);
        heroes.prepare();
    }

    @Test
    void publishingAHeroGivesItItsFoldedVietnameseNameAndItsCodeButADraftGetsNoSlug() throws Exception {
        long fills = audits("HERO_SLUGS_FILLED");
        var draft = heroes.draft("wukong", "Ngộ Không");
        UUID wukong = heroId(draft);
        assertThat(slugRows(wukong)).isEmpty();

        heroes.publish(draft);

        assertThat(slugRows(wukong)).containsExactly(List.of("en-US", "wukong", true),
                List.of("vi-VN", "ngo-khong", true));
        assertThat(jdbc.sql("SELECT DISTINCT created_by_issuer || ' ' || created_by_subject FROM hero.hero_slug")
                .query(String.class).list()).containsExactly("urn:wikiaov:system public-slugs");
        assertThat(audits("HERO_SLUGS_FILLED") - fills).isEqualTo(1);
    }

    @Test
    void aHeroHoldingFormsGetsSlugsAndItsFormsGetNone() throws Exception {
        var holderDraft = heroes.holderDraft("flowborn", "Flowborn");
        var formDraft = heroes.draft("flowborn-ad", "Flowborn Xạ thủ");
        heroes.holdForms(heroId(holderDraft), heroId(formDraft));

        heroes.publish(formDraft);
        heroes.publish(holderDraft);

        assertThat(slugRows(heroId(formDraft))).isEmpty();
        assertThat(slugRows(heroId(holderDraft))).containsExactly(List.of("en-US", "flowborn", true),
                List.of("vi-VN", "flowborn", true));
    }

    @Test
    void aNameThatFoldsIntoAnotherHerosSlugOrCodeGetsTheNextFreeNumber() throws Exception {
        heroes.published("wukong", "Ngộ Không");
        UUID sun = heroes.published("sun", "Ngô Không");
        heroes.draft("ryoma", "Ryoma");
        UUID kaze = heroes.published("kaze", "Ryoma");

        assertThat(slugRows(sun)).containsExactly(List.of("en-US", "sun", true),
                List.of("vi-VN", "ngo-khong-2", true));
        assertThat(slugRows(kaze)).containsExactly(List.of("en-US", "kaze", true),
                List.of("vi-VN", "ryoma-2", true));
    }

    @Test
    void aHeroTakesASlugEqualToItsOwnLegacyCodeButAnotherHeroDoesNot() throws Exception {
        var draft = heroes.draft("wukong", "Ngộ Không");
        jdbc.sql("INSERT INTO hero.hero_code_alias (legacy_code, hero_id) VALUES ('ngo-khong', ?)")
                .param(heroId(draft)).update();
        heroes.publish(draft);
        UUID sun = heroes.published("sun", "Ngô Không");

        assertThat(slugRows(heroId(draft))).contains(List.of("vi-VN", "ngo-khong", true));
        assertThat(slugRows(sun)).contains(List.of("vi-VN", "ngo-khong-2", true));
    }

    @Test
    void aStoredSlugIsNeverDeletedOrRewrittenAndOnlyItsRetirementChanges() throws Exception {
        UUID wukong = heroes.published("wukong", "Ngộ Không");
        UUID airi = heroes.published("airi", "Airi");

        assertThatThrownBy(() -> jdbc.sql("DELETE FROM hero.hero_slug WHERE owner_id=?").param(wukong).update())
                .hasMessageContaining("never deleted");
        assertThatThrownBy(() -> jdbc.sql("UPDATE hero.hero_slug SET slug='ton-ngo-khong' WHERE owner_id=? "
                + "AND locale='vi-VN'").param(wukong).update()).hasMessageContaining("retired or revived");
        assertThatThrownBy(() -> jdbc.sql("UPDATE hero.hero_slug SET owner_id=? WHERE owner_id=? AND locale='vi-VN'")
                .params(airi, wukong).update()).hasMessageContaining("retired or revived");
        assertThat(jdbc.sql("UPDATE hero.hero_slug SET retired_at=now(), version=version+1 WHERE owner_id=? "
                + "AND locale='vi-VN'").param(wukong).update()).isEqualTo(1);
        assertThat(jdbc.sql("UPDATE hero.hero_slug SET retired_at=NULL WHERE owner_id=? AND locale='vi-VN'")
                .param(wukong).update()).isEqualTo(1);
        assertThatThrownBy(() -> jdbc.sql("INSERT INTO hero.hero_slug (id, owner_id, locale, slug, created_at, "
                + "created_by_issuer, created_by_subject) VALUES (?, ?, 'vi-VN', 'ngo-khong', now(), 'test', 'editor')")
                .params(UUID.randomUUID(), airi).update()).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void anEditorSetsANewSlugTheOldOneStaysRetiredAndCanBeRevived() throws Exception {
        UUID wukong = heroes.published("wukong", "Ngộ Không");
        long changes = audits("HERO_SLUG_CHANGED");
        long epoch = epoch();

        var changed = heroes.send(put(slugPath(wukong) + "/vi-VN"), Map.of("slug", "ton-ngo-khong"), 200);

        assertThat(locale(changed, "vi-VN")).containsEntry("current", "ton-ngo-khong");
        assertThat(retired(changed, "vi-VN")).containsExactly("ngo-khong");
        assertThat(locale(changed, "en-US")).containsEntry("current", "wukong").containsEntry("retired", List.of());
        assertThat(epoch()).isGreaterThan(epoch);

        heroes.send(put(slugPath(wukong) + "/vi-VN"), Map.of("slug", "ton-ngo-khong"), 200);
        var revived = heroes.send(put(slugPath(wukong) + "/vi-VN"), Map.of("slug", "ngo-khong"), 200);

        assertThat(locale(revived, "vi-VN")).containsEntry("current", "ngo-khong");
        assertThat(retired(revived, "vi-VN")).containsExactly("ton-ngo-khong");
        assertThat(heroes.send(get(slugPath(wukong)), null, 200)).isEqualTo(revived);
        assertThat(audits("HERO_SLUG_CHANGED") - changes).isEqualTo(2);
        assertThat(slugRows(wukong)).containsExactly(List.of("en-US", "wukong", true),
                List.of("vi-VN", "ngo-khong", true), List.of("vi-VN", "ton-ngo-khong", false));
    }

    @Test
    void aSlugAnotherHeroHoldsOrThatBreaksTheRulesIsRefused() throws Exception {
        UUID wukong = heroes.published("wukong", "Ngộ Không");
        heroes.published("airi", "Airi");
        UUID kaze = heroes.published("kaze", "Kaze");
        jdbc.sql("INSERT INTO hero.hero_code_alias (legacy_code, hero_id) VALUES ('kaze-cu', ?)").param(kaze)
                .update();
        String path = slugPath(wukong);

        assertThat(context(heroes.send(put(path + "/vi-VN"), Map.of("slug", "airi"), 409), "HERO_SLUG_TAKEN"))
                .containsEntry("takenBy", "airi");
        assertThat(context(heroes.send(put(path + "/en-US"), Map.of("slug", "airi"), 409), "HERO_SLUG_TAKEN"))
                .containsEntry("takenBy", "airi");
        assertThat(context(heroes.send(put(path + "/vi-VN"), Map.of("slug", "kaze-cu"), 409), "HERO_SLUG_TAKEN"))
                .containsEntry("takenBy", "kaze");
        assertThat(context(heroes.send(put(path + "/vi-VN"), Map.of("slug", "Ngo Khong"), 400),
                "HERO_SLUG_INVALID")).containsEntry("violation", "INVALID");
        assertThat(context(heroes.send(put(path + "/vi-VN"), Map.of("slug", UUID.randomUUID().toString()), 400),
                "HERO_SLUG_INVALID")).containsEntry("violation", "UUID_SHAPED");
        assertThat(heroes.send(put(path + "/th-TH"), Map.of("slug", "ngo-khong"), 422))
                .containsEntry("code", "HERO_INVALID_CONTENT");
        mvc.perform(put(path + "/vi-VN").with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"),
                new SimpleGrantedAuthority("hero:write"))).contentType(MediaType.APPLICATION_JSON)
                .content("{\"slug\":\"ton-ngo-khong\"}")).andExpect(status().isForbidden());

        assertThat(slugRows(wukong)).containsExactly(List.of("en-US", "wukong", true),
                List.of("vi-VN", "ngo-khong", true));
    }

    @Test
    void aFormAnUnpublishedHeroAndAnUnknownHeroHaveNoSlugToSet() throws Exception {
        var holderDraft = heroes.holderDraft("flowborn", "Flowborn");
        var formDraft = heroes.draft("flowborn-ad", "Flowborn Xạ thủ");
        heroes.holdForms(heroId(holderDraft), heroId(formDraft));
        heroes.publish(formDraft);
        UUID unknown = UUID.randomUUID();

        assertThat(heroes.send(put(slugPath(heroId(formDraft)) + "/vi-VN"), Map.of("slug", "flowborn-xa-thu"), 422))
                .containsEntry("code", "HERO_INVALID_CONTENT");
        assertThat(heroes.send(put(slugPath(heroId(holderDraft)) + "/vi-VN"), Map.of("slug", "flowborn"), 422))
                .containsEntry("code", "HERO_INVALID_CONTENT");
        assertThat(heroes.send(put(slugPath(unknown) + "/vi-VN"), Map.of("slug", "flowborn"), 404))
                .containsEntry("code", "HERO_NOT_FOUND");
        assertThat(heroes.send(get(slugPath(unknown)), null, 404)).containsEntry("code", "HERO_NOT_FOUND");
        assertThat((List<Map<String, Object>>) heroes.send(get(slugPath(heroId(holderDraft))), null, 200)
                .get("entries")).extracting(entry -> entry.get("locale"), entry -> entry.get("current"))
                .containsExactly(tuple("vi-VN", null),
                        tuple("en-US", null));
        heroes.send(get(slugPath(heroId(holderDraft)) + "?unknown=1"), null, 400);
    }

    @Test
    void theStartupFillStoresWhatIsMissingOnceAndThenChangesNothing() throws Exception {
        UUID wukong = heroes.published("wukong", "Ngộ Không");
        UUID draftOnly = heroId(heroes.draft("airi", "Airi"));
        // A database from before the slugs: TRUNCATE skips the guard, which only rejects row deletes.
        jdbc.sql("TRUNCATE hero.hero_slug").update();
        long epoch = epoch();

        assertThat(heroSlugs.ensureMissingForAll()).isEqualTo(2);
        assertThat(epoch()).isEqualTo(epoch + 1);
        assertThat(heroSlugs.ensureMissingForAll()).isZero();
        assertThat(epoch()).isEqualTo(epoch + 1);

        assertThat(slugRows(wukong)).containsExactly(List.of("en-US", "wukong", true),
                List.of("vi-VN", "ngo-khong", true));
        assertThat(slugRows(draftOnly)).isEmpty();
    }

    /** Locale, slug and whether it is current, by locale and then creation. */
    private List<List<Object>> slugRows(UUID hero) {
        return jdbc.sql("SELECT locale, slug, retired_at IS NULL FROM hero.hero_slug WHERE owner_id=? "
                + "ORDER BY locale, created_at, slug").param(hero)
                .query((row, number) -> List.<Object>of(row.getString(1), row.getString(2), row.getBoolean(3)))
                .list();
    }

    private long audits(String action) {
        return jdbc.sql("SELECT count(*) FROM access.audit_event WHERE action=? AND aggregate_type='PUBLIC_SLUG'")
                .param(action).query(Long.class).single();
    }

    private long epoch() {
        return jdbc.sql("SELECT epoch FROM platform.catalog_cache_epoch WHERE id=1").query(Long.class).single();
    }

    private static String slugPath(UUID hero) {
        return ROOT + "/admin/heroes/" + hero + "/slugs";
    }

    private static Map<String, Object> locale(Map<String, Object> view, String locale) {
        return ((List<Map<String, Object>>) view.get("entries")).stream()
                .filter(entry -> entry.get("locale").equals(locale)).findFirst()
                .orElseThrow(() -> new AssertionError("No row for " + locale));
    }

    private static List<Object> retired(Map<String, Object> view, String locale) {
        return ((List<Map<String, Object>>) locale(view, locale).get("retired")).stream()
                .map(row -> row.get("slug")).toList();
    }

    private static Map<String, Object> context(Map<String, Object> problem, String code) {
        assertThat(problem).containsEntry("code", code);
        return (Map<String, Object>) problem.get("context");
    }
}
