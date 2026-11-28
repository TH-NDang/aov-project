package com.wikiaov.item.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.arcana.internal.slug.application.ArcanaSlugs;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.json.JsonMapper;

/**
 * Per-locale public slugs of the armory catalogs (V093): items, arcana, spells and enchantments share the rules, so
 * the cases are spread over the kinds that are quickest to publish.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class WarehouseSlugsIntegrationTest {
    private static final String ROOT = "/api/wiki/v1/admin";
    private static final UUID RULESET = UUID.randomUUID();
    private static final UUID PATCH = UUID.randomUUID();
    private static final UUID VARIANT = UUID.randomUUID();

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    ArcanaSlugs arcanaSlugs;
    @MockitoBean
    MediaAssets media;
    @MockitoBean
    GameplayContexts contexts;
    private final Map<UUID, MediaSemanticType> iconTypes = new HashMap<>();

    @BeforeEach
    void setup() throws Exception {
        for (String module : List.of("item", "arcana", "spell", "enchantment")) {
            jdbc.sql("TRUNCATE " + module + "." + module + " CASCADE").update();
        }
        jdbc.sql("TRUNCATE item.item_category CASCADE").update();
        jdbc.sql("DELETE FROM terminology.translation WHERE entry_id IN "
                + "(SELECT id FROM terminology.entry WHERE kind = 'spell')").update();
        jdbc.sql("DELETE FROM terminology.entry WHERE kind = 'spell'").update();
        jdbc.sql("INSERT INTO patch.gameplay_ruleset(id,code,description,created_at) VALUES(?,?,?,now()) "
                + "ON CONFLICT DO NOTHING").params(RULESET, "slug-tests", "Tests").update();
        jdbc.sql("INSERT INTO patch.game_patch(id,code,created_at,created_by_issuer,created_by_subject) "
                + "VALUES(?,?,now(),'test','editor') ON CONFLICT DO NOTHING").params(PATCH, "slug-tests").update();
        jdbc.sql("INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,"
                + "published_at,created_at) VALUES(?,?,?,'standard',1,'PUBLISHED',now(),now()) ON CONFLICT DO NOTHING")
                .params(VARIANT, PATCH, RULESET).update();
        when(contexts.variant(VARIANT)).thenReturn(new PatchVariantReference(VARIANT, PATCH, RULESET, null, 1, true));
        when(contexts.active(any())).thenReturn(List.of());
        when(media.find(any(UUID.class))).thenAnswer(call -> {
            UUID id = call.getArgument(0);
            var type = iconTypes.get(id);
            return type == null
                    ? Optional.empty()
                    : Optional.of(new MediaAssetReference(id, type, MediaAssetState.ACTIVE,
                            new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/png", 64, 64,
                                    "/media/" + id + ".png")));
        });
        send(put(ROOT + "/item-categories/attack"), Map.of("expectedVersion", 0, "displayOrder", 0,
                "translations", List.of(Map.of("locale", "vi-VN", "name", "Công"))), 200);
    }

    @Test
    void publishingGivesTheCodeInVietnameseAndTheFoldedEnglishNameButADraftGetsNoSlug() throws Exception {
        long fills = audits("ARCANA_SLUGS_FILLED");
        var draft = create("arcana", "red-attack", arcana("Ngọc công", "Attack Mark"));
        UUID id = id(draft);
        assertThat(slugRows("arcana", id)).isEmpty();

        publish("arcana", draft);

        assertThat(slugRows("arcana", id)).containsExactly(List.of("en-US", "attack-mark", true),
                List.of("vi-VN", "red-attack", true));
        assertThat(jdbc.sql("SELECT DISTINCT created_by_issuer || ' ' || created_by_subject FROM arcana.arcana_slug")
                .query(String.class).list()).containsExactly("urn:wikiaov:system public-slugs");
        assertThat(audits("ARCANA_SLUGS_FILLED") - fills).isEqualTo(1);
    }

    @Test
    void anEnglishNameCopiedFromTheVietnameseNameOrNoEnglishNameGivesNoEnglishSlug() throws Exception {
        UUID skadi = published("items", "bang-nhan-skadi", item("Băng nhãn Skadi", "Băng nhãn Skadi"));
        UUID purify = published("spells", "thanh-tay", spell("Thanh tẩy", null));

        assertThat(slugRows("item", skadi)).containsExactly(List.of("vi-VN", "bang-nhan-skadi", true));
        assertThat(slugRows("spell", purify)).containsExactly(List.of("vi-VN", "thanh-tay", true));
    }

    @Test
    void theEnglishNameTheReferenceSettingsLayOverASpellGivesItsEnglishSlug() throws Exception {
        var draft = create("spells", "cap-cuu", spell("Cấp cứu", "Cấp cứu"));
        UUID heal = id(draft);
        UUID entry = UUID.randomUUID();
        jdbc.sql("INSERT INTO terminology.entry (id, reference_key, kind, display_order) VALUES (?, ?, 'spell', 9000)")
                .params(entry, heal.toString()).update();
        jdbc.sql("INSERT INTO terminology.translation (id, entry_id, locale, name, description, aliases) "
                + "VALUES (?, ?, 'en-US', 'Heal', '', '[]'::jsonb)").params(UUID.randomUUID(), entry).update();

        publish("spells", draft);

        assertThat(slugRows("spell", heal)).containsExactly(List.of("en-US", "heal", true),
                List.of("vi-VN", "cap-cuu", true));
    }

    @Test
    void anEnglishNameThatFoldsIntoAnotherEntrysCodeGetsTheNextFreeNumber() throws Exception {
        published("arcana", "attack", arcana("Ngọc công", "Defense"));
        UUID power = published("arcana", "power", arcana("Ngọc sức mạnh", "Attack"));

        assertThat(slugRows("arcana", power)).contains(List.of("en-US", "attack-2", true));
    }

    @Test
    void aStoredSlugIsNeverDeletedOrRewrittenAndOnlyItsRetirementChanges() throws Exception {
        UUID attack = published("arcana", "attack", arcana("Ngọc công", null));
        UUID power = published("arcana", "power", arcana("Ngọc sức mạnh", null));

        assertThatThrownBy(() -> jdbc.sql("DELETE FROM arcana.arcana_slug WHERE owner_id=?").param(attack).update())
                .hasMessageContaining("never deleted");
        assertThatThrownBy(() -> jdbc.sql("UPDATE arcana.arcana_slug SET slug='other' WHERE owner_id=?")
                .param(attack).update()).hasMessageContaining("retired or revived");
        assertThatThrownBy(() -> jdbc.sql("UPDATE arcana.arcana_slug SET owner_id=? WHERE owner_id=?")
                .params(power, attack).update()).hasMessageContaining("retired or revived");
        assertThat(jdbc.sql("UPDATE arcana.arcana_slug SET retired_at=now(), version=version+1 WHERE owner_id=?")
                .param(attack).update()).isEqualTo(1);
        assertThat(jdbc.sql("UPDATE arcana.arcana_slug SET retired_at=NULL WHERE owner_id=?").param(attack)
                .update()).isEqualTo(1);
        assertThatThrownBy(() -> jdbc.sql("INSERT INTO arcana.arcana_slug (id, owner_id, locale, slug, created_at, "
                + "created_by_issuer, created_by_subject) VALUES (?, ?, 'vi-VN', 'attack', now(), 'test', 'editor')")
                .params(UUID.randomUUID(), power).update()).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void anEditorSetsANewSlugTheOldOneStaysRetiredAndCanBeRevived() throws Exception {
        UUID attack = published("arcana", "attack", arcana("Ngọc công", "Attack"));
        long changes = audits("ARCANA_SLUG_CHANGED");
        long epoch = epoch();

        var changed = send(put(slugPath("arcana", attack) + "/vi-VN"), Map.of("slug", "ngoc-cong"), 200);

        assertThat(locale(changed, "vi-VN")).containsEntry("current", "ngoc-cong");
        assertThat(retired(changed, "vi-VN")).containsExactly("attack");
        assertThat(locale(changed, "en-US")).containsEntry("current", "attack").containsEntry("retired", List.of());
        assertThat(epoch()).isGreaterThan(epoch);

        send(put(slugPath("arcana", attack) + "/vi-VN"), Map.of("slug", "ngoc-cong"), 200);
        var revived = send(put(slugPath("arcana", attack) + "/vi-VN"), Map.of("slug", "attack"), 200);

        assertThat(locale(revived, "vi-VN")).containsEntry("current", "attack");
        assertThat(retired(revived, "vi-VN")).containsExactly("ngoc-cong");
        assertThat(send(get(slugPath("arcana", attack)), null, 200)).isEqualTo(revived);
        assertThat(audits("ARCANA_SLUG_CHANGED") - changes).isEqualTo(2);
    }

    @Test
    void aSlugAnotherEntryHoldsOrThatBreaksTheRulesIsRefused() throws Exception {
        UUID attack = published("arcana", "attack", arcana("Ngọc công", null));
        published("arcana", "power", arcana("Ngọc sức mạnh", null));
        var draft = create("arcana", "unpublished", arcana("Ngọc nháp", null));
        String path = slugPath("arcana", attack);

        assertThat(context(send(put(path + "/vi-VN"), Map.of("slug", "power"), 409), "ARCANA_SLUG_TAKEN"))
                .containsEntry("takenBy", "power");
        assertThat(context(send(put(path + "/en-US"), Map.of("slug", "unpublished"), 409), "ARCANA_SLUG_TAKEN"))
                .containsEntry("takenBy", "unpublished");
        assertThat(context(send(put(path + "/vi-VN"), Map.of("slug", "Ngoc Cong"), 400), "ARCANA_SLUG_INVALID"))
                .containsEntry("violation", "INVALID");
        assertThat(context(send(put(path + "/vi-VN"), Map.of("slug", UUID.randomUUID().toString()), 400),
                "ARCANA_SLUG_INVALID")).containsEntry("violation", "UUID_SHAPED");
        assertThat(send(put(path + "/th-TH"), Map.of("slug", "attack"), 422))
                .containsEntry("code", "ARCANA_INVALID_CONTENT");
        assertThat(send(put(slugPath("arcana", id(draft)) + "/vi-VN"), Map.of("slug", "nhap"), 422))
                .containsEntry("code", "ARCANA_INVALID_CONTENT");
        mvc.perform(put(path + "/vi-VN").with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"),
                new SimpleGrantedAuthority("arcana:write"))).contentType(MediaType.APPLICATION_JSON)
                .content("{\"slug\":\"ngoc-cong\"}")).andExpect(status().isForbidden());

        assertThat(slugRows("arcana", attack)).containsExactly(List.of("vi-VN", "attack", true));
    }

    @ParameterizedTest
    @CsvSource({"items,ITEM", "arcana,ARCANA", "spells,SPELL", "enchantments,ENCHANTMENT"})
    void anUnknownEntryHasNoSlugsToReadOrSet(String path, String kind) throws Exception {
        String slugs = ROOT + "/" + path + "/" + UUID.randomUUID() + "/slugs";

        assertThat(send(get(slugs), null, 404)).containsEntry("code", kind + "_NOT_FOUND");
        assertThat(send(put(slugs + "/vi-VN"), Map.of("slug", "unknown"), 404)).containsEntry("code",
                kind + "_NOT_FOUND");
        send(get(slugs + "?unknown=1"), null, 400);
    }

    @Test
    void thePublicSlugIndexListsPublishedEntriesOnly() throws Exception {
        UUID attack = published("arcana", "attack", arcana("Ngọc công", "Attack Mark"));
        create("arcana", "unpublished", arcana("Ngọc nháp", null));

        var entries = (List<Map<String, Object>>) send(get("/api/wiki/v1/slugs"), null, 200).get("entries");

        assertThat(entries.stream().filter(entry -> entry.get("kind").equals("arcana")).toList())
                .containsExactly(Map.of("kind", "arcana", "id", attack.toString(), "code", "attack", "slugs",
                        Map.of("en-US", "attack-mark", "vi-VN", "attack"), "retired", Map.of(), "aliases", List.of()));
    }

    @Test
    void theStartupFillStoresWhatIsMissingOnceAndThenChangesNothing() throws Exception {
        UUID attack = published("arcana", "attack", arcana("Ngọc công", "Attack Mark"));
        UUID draft = id(create("arcana", "unpublished", arcana("Ngọc nháp", null)));
        // A database from before the slugs: TRUNCATE skips the guard, which only rejects row deletes.
        jdbc.sql("TRUNCATE arcana.arcana_slug").update();
        long epoch = epoch();

        assertThat(arcanaSlugs.ensureMissingForAll()).isEqualTo(2);
        assertThat(epoch()).isEqualTo(epoch + 1);
        assertThat(arcanaSlugs.ensureMissingForAll()).isZero();
        assertThat(epoch()).isEqualTo(epoch + 1);

        assertThat(slugRows("arcana", attack)).containsExactly(List.of("en-US", "attack-mark", true),
                List.of("vi-VN", "attack", true));
        assertThat(slugRows("arcana", draft)).isEmpty();
    }

    private Map<String, Object> arcana(String vietnamese, @Nullable String english) {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", icon(MediaSemanticType.ARCANA_ICON));
        content.put("color", "RED");
        content.put("tier", 3);
        content.put("stats", List.of(Map.of("key", "physical-attack", "value", 3, "unit", "points")));
        content.put("translations", translations(vietnamese, english));
        return content;
    }

    private Map<String, Object> item(String vietnamese, @Nullable String english) {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", icon(MediaSemanticType.ITEM_ICON));
        content.put("tier", 1);
        content.put("price", 250);
        content.put("categoryCode", "attack");
        content.put("shopPositions", List.of(Map.of("categoryCode", "attack", "row", 0, "column", 0)));
        content.put("recipeStatus", "NONE");
        content.put("components", List.of());
        content.put("translations", translations(vietnamese, english));
        return content;
    }

    private Map<String, Object> spell(String vietnamese, @Nullable String english) {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", icon(MediaSemanticType.SPELL_ICON));
        content.put("cooldownSeconds", 30);
        content.put("unlockType", "ACCOUNT_CREATION");
        content.put("availability", "AVAILABLE");
        content.put("legacy", false);
        content.put("translations", translations(vietnamese, english));
        return content;
    }

    private static List<Map<String, Object>> translations(String vietnamese, @Nullable String english) {
        return english == null
                ? List.of(Map.of("locale", "vi-VN", "name", vietnamese, "description", "Mô tả"))
                : List.of(Map.of("locale", "vi-VN", "name", vietnamese, "description", "Mô tả"),
                        Map.of("locale", "en-US", "name", english, "description", "Description"));
    }

    private UUID published(String path, String code, Map<String, Object> content) throws Exception {
        var draft = create(path, code, content);
        publish(path, draft);
        return id(draft);
    }

    private Map<String, Object> create(String path, String code, Map<String, Object> content) throws Exception {
        var body = new HashMap<String, Object>();
        body.put("code", code);
        body.put("rulesetId", RULESET);
        body.put("effectiveFromPatchVariantId", VARIANT);
        body.put("initialLocale", "vi-VN");
        body.put("name", "Mục thử nghiệm");
        body.put("content", content);
        return send(post(ROOT + "/" + path), body, 201);
    }

    private void publish(String path, Map<String, Object> draft) throws Exception {
        var revision = (Map<String, Object>) draft.get("revision");
        send(post(ROOT + "/" + path + "/" + draft.get("id") + "/drafts/" + revision.get("id") + "/publish"),
                Map.of("expectedVersion", revision.get("version")), 200);
    }

    private UUID icon(MediaSemanticType type) {
        UUID id = UUID.randomUUID();
        iconTypes.put(id, type);
        return id;
    }

    /** Locale, slug and whether it is current, by locale and then creation. */
    private List<List<Object>> slugRows(String module, UUID owner) {
        return jdbc.sql("SELECT locale, slug, retired_at IS NULL FROM " + module + "." + module + "_slug "
                + "WHERE owner_id=? ORDER BY locale, created_at, slug").param(owner)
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

    private Map<String, Object> send(MockHttpServletRequestBuilder request, @Nullable Object body, int expected)
            throws Exception {
        var grants = List.of("catalog:read", "item:write", "item:publish", "arcana:write", "arcana:publish",
                "spell:write", "spell:publish", "enchantment:write", "enchantment:publish", "patch:write");
        request.with(jwt().jwt(token -> token.issuer("https://test.example/issuer").subject("editor"))
                .authorities(grants.stream().map(SimpleGrantedAuthority::new).toArray(SimpleGrantedAuthority[]::new)));
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        String response = mvc.perform(request).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return response.isEmpty() ? Map.of() : json.readValue(response, Map.class);
    }

    private static UUID id(Map<String, Object> entry) {
        return UUID.fromString(entry.get("id").toString());
    }

    private static String slugPath(String path, UUID id) {
        return ROOT + "/" + path + "/" + id + "/slugs";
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
