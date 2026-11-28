package com.wikiaov.terminology.internal.web;

import static com.wikiaov.PublicSlugTables.context;
import static com.wikiaov.PublicSlugTables.locale;
import static com.wikiaov.PublicSlugTables.retired;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.PublicSlugTables;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.terminology.internal.slug.application.TermSlugs;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.json.JsonMapper;

/**
 * Per-locale public slugs of glossary terms (V093): the startup fill of the terms the migrations seed, the fill after
 * a settings save and the editor's changes. Terms are keyed by reference key, so every test adds terms of its own.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class TermSlugsIntegrationTest {
    private static final String ADMIN = "/api/wiki/v1/admin";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    TermSlugs termSlugs;
    private PublicSlugTables tables;

    @BeforeEach
    void prepare() {
        tables = new PublicSlugTables(jdbc);
    }

    @Test
    void theStartupFillGivesTheSeededGlossaryTermsTheirSlugsAndSkipsTheTranslationOnlyWords() {
        assertThat(slugRows("noi-tai")).containsExactly(List.of("en-US", "passive", true),
                List.of("vi-VN", "noi-tai", true));
        assertThat(slugRows("caesar")).isEmpty();
        assertThat(jdbc.sql("SELECT DISTINCT created_by_issuer || ' ' || created_by_subject FROM terminology.term_slug "
                + "WHERE reference_key='noi-tai'").query(String.class).list())
                .containsExactly("urn:wikiaov:system public-slugs");
    }

    @Test
    void savingTheSettingsGivesANewGlossaryTermItsSlugsAndATranslationOnlyWordNone() throws Exception {
        long fills = tables.audits("REFERENCE_SLUGS_FILLED");

        save(term("phan-don", true, "Phản đòn", "Counterattack"),
                term("Phan_Xa", true, "Phản xạ nhanh", "Phản xạ nhanh"),
                term("chi-dich", false, "Chỉ dịch", "Translation only"));

        assertThat(slugRows("phan-don")).containsExactly(List.of("en-US", "counterattack", true),
                List.of("vi-VN", "phan-don", true));
        assertThat(slugRows("Phan_Xa")).containsExactly(List.of("vi-VN", "phan-xa-nhanh", true));
        assertThat(slugRows("chi-dich")).isEmpty();
        assertThat(tables.audits("REFERENCE_SLUGS_FILLED") - fills).isEqualTo(1);
    }

    @Test
    void anEditorSetsANewSlugTheOldOneStaysRetiredAndCanBeRevived() throws Exception {
        save(term("hut-nang-luong", true, "Hút năng lượng", "Energy drain"));
        long epoch = tables.epoch();
        String path = ADMIN + "/reference-terms/hut-nang-luong/slugs";

        var changed = send(put(path + "/en-US"), Map.of("slug", "energy-leech"), editor(), 200);

        assertThat(locale(changed, "en-US")).containsEntry("current", "energy-leech");
        assertThat(retired(changed, "en-US")).containsExactly("energy-drain");
        assertThat(tables.epoch()).isGreaterThan(epoch);
        var revived = send(put(path + "/en-US"), Map.of("slug", "energy-drain"), editor(), 200);
        assertThat(locale(revived, "en-US")).containsEntry("current", "energy-drain");
        assertThat(send(get(path), null, reader(), 200)).isEqualTo(revived);
    }

    @Test
    void aSlugAnotherTermHoldsOrThatBreaksTheRulesIsRefused() throws Exception {
        save(term("chong-chiu", true, "Chống chịu", "Toughness"));
        String path = ADMIN + "/reference-terms/chong-chiu/slugs";

        assertThat(context(send(put(path + "/en-US"), Map.of("slug", "passive"), editor(), 409),
                "REFERENCE_SLUG_TAKEN")).containsEntry("takenBy", "noi-tai");
        assertThat(context(send(put(path + "/vi-VN"), Map.of("slug", "noi-tai"), editor(), 409),
                "REFERENCE_SLUG_TAKEN")).containsEntry("takenBy", "noi-tai");
        assertThat(context(send(put(path + "/vi-VN"), Map.of("slug", "Chong Chiu"), editor(), 400),
                "REFERENCE_SLUG_INVALID")).containsEntry("violation", "INVALID");
        assertThat(send(put(path + "/th-TH"), Map.of("slug", "chong-chiu"), editor(), 422)).containsEntry("code",
                "REFERENCE_INVALID_LOCALE");
        assertThat(send(put(ADMIN + "/reference-terms/caesar/slugs/vi-VN"), Map.of("slug", "ta-than"), editor(), 422))
                .containsEntry("code", "REFERENCE_INVALID_SETTINGS");
        assertThat(send(put(ADMIN + "/reference-terms/khong-co/slugs/vi-VN"), Map.of("slug", "khong-co"), editor(),
                404)).containsEntry("code", "REFERENCE_TERM_NOT_FOUND");
        send(put(path + "/vi-VN"), Map.of("slug", "chong-chiu-moi"), reader(), 403);

        assertThat(slugRows("chong-chiu")).containsExactly(List.of("en-US", "toughness", true),
                List.of("vi-VN", "chong-chiu", true));
    }

    @Test
    void aTermsSlugsOutliveItsEntryAndLeaveThePublicIndexWithIt() throws Exception {
        save(term("tam-xa", true, "Tầm xa", "Range"));
        assertThat(indexed("tam-xa")).isTrue();

        saveWithout("tam-xa");

        assertThat(slugRows("tam-xa")).hasSize(2);
        assertThat(indexed("tam-xa")).isFalse();
        assertThatThrownBy(() -> jdbc.sql("DELETE FROM terminology.term_slug WHERE reference_key='tam-xa'").update())
                .hasMessageContaining("never deleted");
    }

    @Test
    void aNewTermMayNotTakeAnotherTermsSlugAsItsKeyButATermListedAgainKeepsItsOwn() throws Exception {
        var refused = write(entities -> entities.add(term("passive", true, "Bị động", "Passive")), 422);

        assertThat(context(refused, "REFERENCE_INVALID_SETTINGS")).containsEntry("referenceKey", "passive")
                .containsEntry("takenBy", "noi-tai");
        assertThat(slugRows("passive")).isEmpty();
        save(term("tam-xa", true, "Tầm xa", "Range"));
        saveWithout("tam-xa");
        save(term("tam-xa", true, "Tầm xa", "Range"));
        assertThat(indexed("tam-xa")).isTrue();
    }

    @Test
    void theStartupFillStoresWhatIsMissingOnceAndThenChangesNothing() {
        // A database from before the slugs: TRUNCATE skips the guard, which only rejects row deletes.
        jdbc.sql("TRUNCATE terminology.term_slug").update();
        long epoch = tables.epoch();

        assertThat(termSlugs.ensureMissingForAll()).isPositive();
        assertThat(tables.epoch()).isEqualTo(epoch + 1);
        assertThat(termSlugs.ensureMissingForAll()).isZero();
        assertThat(tables.epoch()).isEqualTo(epoch + 1);
        assertThat(slugRows("noi-tai")).containsExactly(List.of("en-US", "passive", true),
                List.of("vi-VN", "noi-tai", true));
    }

    private static Map<String, Object> term(String key, boolean listed, String vietnamese, String english) {
        return Map.of("id", key, "kind", "term", "inGlossary", listed, "translations", List.of(
                Map.of("locale", "vi-VN", "name", vietnamese, "aliases", List.of(), "description", ""),
                Map.of("locale", "en-US", "name", english, "aliases", List.of(), "description", "")));
    }

    /** Saves the current settings with these terms added, or replacing the entries with their keys. */
    @SafeVarargs
    private void save(Map<String, Object>... terms) throws Exception {
        var keys = Arrays.stream(terms).map(term -> term.get("id")).toList();
        write(entities -> {
            entities.removeIf(entity -> "term".equals(entity.get("kind")) && keys.contains(entity.get("id")));
            entities.addAll(List.of(terms));
        });
    }

    private void saveWithout(String key) throws Exception {
        write(entities -> entities
                .removeIf(entity -> "term".equals(entity.get("kind")) && key.equals(entity.get("id"))));
    }

    private void write(Consumer<List<Map<String, Object>>> change) throws Exception {
        write(change, 200);
    }

    /** Saves the current settings changed by {@code change} and expects the status. */
    private Map<String, Object> write(Consumer<List<Map<String, Object>>> change, int expected) throws Exception {
        var current = send(get(ADMIN + "/reference-settings"), null, reader(), 200);
        var settings = new HashMap<>((Map<String, Object>) current.get("settings"));
        var entities = new ArrayList<>((List<Map<String, Object>>) settings.get("entities"));
        change.accept(entities);
        settings.put("entities", entities);
        return send(put(ADMIN + "/reference-settings"), Map.of("expectedVersion", current.get("version"), "settings",
                settings), editor(), expected);
    }

    private boolean indexed(String key) throws Exception {
        var entries = (List<Map<String, Object>>) send(get("/api/wiki/v1/slugs"), null, reader(), 200).get("entries");
        return entries.stream().anyMatch(entry -> entry.get("kind").equals("term") && entry.get("code").equals(key));
    }

    private List<List<Object>> slugRows(String key) {
        return tables.rows("terminology.term_slug", "reference_key", key);
    }

    private Map<String, Object> send(MockHttpServletRequestBuilder request, @Nullable Object body,
            RequestPostProcessor actor, int expected) throws Exception {
        request.with(actor);
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        String response = mvc.perform(request).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return response.isEmpty() ? Map.of() : json.readValue(response, Map.class);
    }

    private static RequestPostProcessor reader() {
        return jwt().jwt(token -> token.issuer("https://issuer.test").subject("reader"))
                .authorities(new SimpleGrantedAuthority("catalog:read"));
    }

    private static RequestPostProcessor editor() {
        return jwt().jwt(token -> token.issuer("https://issuer.test").subject("editor"))
                .authorities(new SimpleGrantedAuthority("catalog:read"), new SimpleGrantedAuthority("hero:write"));
    }
}
