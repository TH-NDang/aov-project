package com.wikiaov.item.internal.web;

import static com.wikiaov.PublicSlugTables.context;
import static com.wikiaov.PublicSlugTables.locale;
import static com.wikiaov.PublicSlugTables.retired;
import static com.wikiaov.item.internal.web.WarehouseFixture.ROOT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.PublicSlugTables;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.arcana.internal.slug.application.ArcanaSlugs;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.patch.GameplayContexts;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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
    private WarehouseFixture warehouse;
    private PublicSlugTables tables;

    @BeforeEach
    void setup() throws Exception {
        warehouse = new WarehouseFixture(mvc, json, jdbc, media, contexts);
        warehouse.prepare();
        jdbc.sql("DELETE FROM terminology.translation WHERE entry_id IN "
                + "(SELECT id FROM terminology.entry WHERE kind = 'spell')").update();
        jdbc.sql("DELETE FROM terminology.entry WHERE kind = 'spell'").update();
        warehouse.category();
        tables = new PublicSlugTables(jdbc);
    }

    @Test
    void publishingGivesTheCodeInVietnameseAndTheFoldedEnglishNameButADraftGetsNoSlug() throws Exception {
        long fills = tables.audits("ARCANA_SLUGS_FILLED");
        var draft = warehouse.create("arcana", "red-attack", arcana("Ngọc công", "Attack Mark"));
        UUID id = id(draft);
        assertThat(slugRows("arcana", id)).isEmpty();

        warehouse.publish("arcana", draft);

        assertThat(slugRows("arcana", id)).containsExactly(List.of("en-US", "attack-mark", true),
                List.of("vi-VN", "red-attack", true));
        assertThat(tables.creators("arcana.arcana_slug")).containsExactly("urn:wikiaov:system public-slugs");
        assertThat(tables.audits("ARCANA_SLUGS_FILLED") - fills).isEqualTo(1);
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
        var draft = warehouse.create("spells", "cap-cuu", spell("Cấp cứu", "Cấp cứu"));
        UUID heal = id(draft);
        UUID entry = UUID.randomUUID();
        jdbc.sql("INSERT INTO terminology.entry (id, reference_key, kind, display_order) VALUES (?, ?, 'spell', 9000)")
                .params(entry, heal.toString()).update();
        jdbc.sql("INSERT INTO terminology.translation (id, entry_id, locale, name, description, aliases) "
                + "VALUES (?, ?, 'en-US', 'Heal', '', '[]'::jsonb)").params(UUID.randomUUID(), entry).update();

        warehouse.publish("spells", draft);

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
        long changes = tables.audits("ARCANA_SLUG_CHANGED");
        long epoch = tables.epoch();

        var changed = warehouse.send(put(slugPath("arcana", attack) + "/vi-VN"), Map.of("slug", "ngoc-cong"), 200);

        assertThat(locale(changed, "vi-VN")).containsEntry("current", "ngoc-cong");
        assertThat(retired(changed, "vi-VN")).containsExactly("attack");
        assertThat(locale(changed, "en-US")).containsEntry("current", "attack").containsEntry("retired", List.of());
        assertThat(tables.epoch()).isGreaterThan(epoch);

        warehouse.send(put(slugPath("arcana", attack) + "/vi-VN"), Map.of("slug", "ngoc-cong"), 200);
        var revived = warehouse.send(put(slugPath("arcana", attack) + "/vi-VN"), Map.of("slug", "attack"), 200);

        assertThat(locale(revived, "vi-VN")).containsEntry("current", "attack");
        assertThat(retired(revived, "vi-VN")).containsExactly("ngoc-cong");
        assertThat(warehouse.send(get(slugPath("arcana", attack)), null, 200)).isEqualTo(revived);
        assertThat(tables.audits("ARCANA_SLUG_CHANGED") - changes).isEqualTo(2);
    }

    @ParameterizedTest
    @CsvSource({"items,item", "spells,spell", "enchantments,enchantment"})
    void everyOtherArmoryKindGetsItsSlugsAtPublicationAndAnEditorChangesThem(String path, String module)
            throws Exception {
        UUID id = published(path, "khien-aegis", content(path, "Khiên Aegis", "Aegis Shield"));
        String kind = module.toUpperCase();
        long changes = tables.audits(kind + "_SLUG_CHANGED");

        assertThat(slugRows(module, id)).containsExactly(List.of("en-US", "aegis-shield", true),
                List.of("vi-VN", "khien-aegis", true));
        var changed = warehouse.send(put(slugPath(path, id) + "/en-US"), Map.of("slug", "aegis"), 200);

        assertThat(locale(changed, "en-US")).containsEntry("current", "aegis");
        assertThat(retired(changed, "en-US")).containsExactly("aegis-shield");
        assertThat(tables.audits(kind + "_SLUG_CHANGED") - changes).isEqualTo(1);
        assertThat(slugRows(module, id)).containsExactly(List.of("en-US", "aegis-shield", false),
                List.of("en-US", "aegis", true), List.of("vi-VN", "khien-aegis", true));
    }

    @Test
    void aSlugAnotherEntryHoldsOrThatBreaksTheRulesIsRefused() throws Exception {
        UUID attack = published("arcana", "attack", arcana("Ngọc công", null));
        published("arcana", "power", arcana("Ngọc sức mạnh", null));
        var draft = warehouse.create("arcana", "unpublished", arcana("Ngọc nháp", null));
        String path = slugPath("arcana", attack);

        assertThat(context(warehouse.send(put(path + "/vi-VN"), Map.of("slug", "power"), 409), "ARCANA_SLUG_TAKEN"))
                .containsEntry("takenBy", "power");
        assertThat(
                context(warehouse.send(put(path + "/en-US"), Map.of("slug", "unpublished"), 409), "ARCANA_SLUG_TAKEN"))
                .containsEntry("takenBy", "unpublished");
        assertThat(
                context(warehouse.send(put(path + "/vi-VN"), Map.of("slug", "Ngoc Cong"), 400), "ARCANA_SLUG_INVALID"))
                .containsEntry("violation", "INVALID");
        assertThat(context(warehouse.send(put(path + "/vi-VN"), Map.of("slug", UUID.randomUUID().toString()), 400),
                "ARCANA_SLUG_INVALID")).containsEntry("violation", "UUID_SHAPED");
        assertThat(warehouse.send(put(path + "/th-TH"), Map.of("slug", "attack"), 422))
                .containsEntry("code", "ARCANA_INVALID_CONTENT");
        assertThat(warehouse.send(put(slugPath("arcana", id(draft)) + "/vi-VN"), Map.of("slug", "nhap"), 422))
                .containsEntry("code", "ARCANA_INVALID_CONTENT");
        mvc.perform(put(path + "/vi-VN").with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"),
                new SimpleGrantedAuthority("arcana:write"))).contentType(MediaType.APPLICATION_JSON)
                .content("{\"slug\":\"ngoc-cong\"}")).andExpect(status().isForbidden());

        assertThat(slugRows("arcana", attack)).containsExactly(List.of("vi-VN", "attack", true));
    }

    @Test
    void aNewEntryMayNotTakeAnotherEntrysSlugAsItsCode() throws Exception {
        published("arcana", "red-attack", arcana("Ngọc công", "Attack Mark"));

        assertThat(warehouse.send(post(ROOT + "/arcana"), Map.of("code", "attack-mark", "rulesetId",
                WarehouseFixture.RULESET, "effectiveFromPatchVariantId", WarehouseFixture.VARIANT, "initialLocale",
                "vi-VN", "name", "Ngọc mới"), 409)).containsEntry("code", "ARCANA_CONFLICT");
        published("items", "attack-mark", item("Kiếm công", null));
    }

    @ParameterizedTest
    @CsvSource({"items,ITEM", "arcana,ARCANA", "spells,SPELL", "enchantments,ENCHANTMENT"})
    void anUnknownEntryHasNoSlugsToReadOrSet(String path, String kind) throws Exception {
        String slugs = ROOT + "/" + path + "/" + UUID.randomUUID() + "/slugs";

        assertThat(warehouse.send(get(slugs), null, 404)).containsEntry("code", kind + "_NOT_FOUND");
        assertThat(warehouse.send(put(slugs + "/vi-VN"), Map.of("slug", "unknown"), 404)).containsEntry("code",
                kind + "_NOT_FOUND");
        warehouse.send(get(slugs + "?unknown=1"), null, 400);
    }

    @Test
    void thePublicSlugIndexListsPublishedEntriesOnly() throws Exception {
        warehouse.openAt(WarehouseFixture.VARIANT, 1);
        UUID attack = published("arcana", "attack", arcana("Ngọc công", "Attack Mark"));
        warehouse.create("arcana", "unpublished", arcana("Ngọc nháp", null));

        assertThat(indexed("arcana")).containsExactly(Map.of("kind", "arcana", "id", attack.toString(), "code",
                "attack", "slugs", Map.of("en-US", "attack-mark", "vi-VN", "attack"), "retired", Map.of(), "aliases",
                List.of()));
    }

    @Test
    void anEntryOnlyAScheduledPatchPublishesHasItsSlugsButIsIndexedOnceTheReleaseComesDue() throws Exception {
        warehouse.openAt(WarehouseFixture.VARIANT, 1);
        UUID later = warehouse.laterVariant();
        var draft = warehouse.create("items", "khien-aegis", later, item("Khiên Aegis", "Aegis Shield"));
        warehouse.publish("items", draft);

        assertThat(slugRows("item", id(draft))).containsExactly(List.of("en-US", "aegis-shield", true),
                List.of("vi-VN", "khien-aegis", true));
        assertThat(indexed("item")).isEmpty();

        warehouse.openAt(later, WarehouseFixture.LATER_ORDINAL);

        assertThat(indexed("item")).singleElement().satisfies(entry -> assertThat(entry).containsEntry("slugs",
                Map.of("en-US", "aegis-shield", "vi-VN", "khien-aegis")));
    }

    @Test
    void theStartupFillStoresWhatIsMissingOnceAndThenChangesNothing() throws Exception {
        UUID attack = published("arcana", "attack", arcana("Ngọc công", "Attack Mark"));
        UUID draft = id(warehouse.create("arcana", "unpublished", arcana("Ngọc nháp", null)));
        // A database from before the slugs: TRUNCATE skips the guard, which only rejects row deletes.
        jdbc.sql("TRUNCATE arcana.arcana_slug").update();
        long epoch = tables.epoch();

        assertThat(arcanaSlugs.ensureMissingForAll()).isEqualTo(2);
        assertThat(tables.epoch()).isEqualTo(epoch + 1);
        assertThat(arcanaSlugs.ensureMissingForAll()).isZero();
        assertThat(tables.epoch()).isEqualTo(epoch + 1);

        assertThat(slugRows("arcana", attack)).containsExactly(List.of("en-US", "attack-mark", true),
                List.of("vi-VN", "attack", true));
        assertThat(slugRows("arcana", draft)).isEmpty();
    }

    /** Content that can be published for an item, a spell or an enchantment. */
    private Map<String, Object> content(String path, String vietnamese, @Nullable String english) throws Exception {
        return switch (path) {
            case "items" -> item(vietnamese, english);
            case "spells" -> spell(vietnamese, english);
            case "enchantments" -> enchantment(vietnamese, english);
            default -> throw new IllegalArgumentException(path);
        };
    }

    /** An enchantment of the branch {@code light}, which it stores first. */
    private Map<String, Object> enchantment(String vietnamese, @Nullable String english) throws Exception {
        warehouse.send(put(ROOT + "/enchantment-branches/light"), Map.of("expectedVersion", 0, "displayOrder", 0,
                "translations", List.of(Map.of("locale", "vi-VN", "name", "Tháp quang minh", "description",
                        "Nhánh ánh sáng"))),
                200);
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", warehouse.icon(MediaSemanticType.ENCHANTMENT_ICON));
        content.put("branchCode", "light");
        content.put("tier", 1);
        content.put("position", 0);
        content.put("translations", translations(vietnamese, english));
        return content;
    }

    private Map<String, Object> arcana(String vietnamese, @Nullable String english) {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", warehouse.icon(MediaSemanticType.ARCANA_ICON));
        content.put("color", "RED");
        content.put("tier", 3);
        content.put("stats", List.of(Map.of("key", "physical-attack", "value", 3, "unit", "points")));
        content.put("translations", translations(vietnamese, english));
        return content;
    }

    private Map<String, Object> item(String vietnamese, @Nullable String english) {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", warehouse.icon(MediaSemanticType.ITEM_ICON));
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
        content.put("iconAssetId", warehouse.icon(MediaSemanticType.SPELL_ICON));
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
        var draft = warehouse.create(path, code, content);
        warehouse.publish(path, draft);
        return id(draft);
    }

    /** The entries of one kind in the public slug index. */
    private List<Map<String, Object>> indexed(String kind) throws Exception {
        var entries = (List<Map<String, Object>>) warehouse.send(get("/api/wiki/v1/slugs"), null, 200).get("entries");
        return entries.stream().filter(entry -> entry.get("kind").equals(kind)).toList();
    }

    /** Locale, slug and whether it is current of an entry's stored slugs in the module's slug table. */
    private List<List<Object>> slugRows(String module, UUID owner) {
        return tables.rows(module + "." + module + "_slug", "owner_id", owner);
    }

    private static UUID id(Map<String, Object> entry) {
        return UUID.fromString(entry.get("id").toString());
    }

    private static String slugPath(String path, UUID id) {
        return ROOT + "/" + path + "/" + id + "/slugs";
    }
}
