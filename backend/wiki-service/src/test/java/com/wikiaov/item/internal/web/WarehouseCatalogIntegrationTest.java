package com.wikiaov.item.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.any;
import static org.mockito.Mockito.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.item.ItemShopQueries;
import com.wikiaov.item.ItemShopQueries.ShopPlace;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.MediaUsageProvider;
import com.wikiaov.media.MediaUsageScope;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.platform.CatalogChangeProvider;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
class WarehouseCatalogIntegrationTest {
    private static final String ROOT = WarehouseFixture.ROOT;
    private static final UUID RULESET = WarehouseFixture.RULESET;
    private static final UUID PATCH = WarehouseFixture.PATCH;
    private static final UUID VARIANT = WarehouseFixture.VARIANT;

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    List<MediaUsageProvider> usageProviders;
    @Autowired
    ItemShopQueries shop;
    @Autowired
    List<CatalogChangeProvider> changeProviders;
    @MockitoBean
    MediaAssets media;
    @MockitoBean
    GameplayContexts contexts;
    private WarehouseFixture warehouse;

    @BeforeEach
    void setup() {
        warehouse = new WarehouseFixture(mvc, json, jdbc, media, contexts);
        warehouse.prepare();
    }

    @Test
    void allCatalogsPersistIncompleteDraftsAndRejectMissingPermissionsStaleVersionsAndWrongMedia() throws Exception {
        for (String path : List.of("items", "arcana", "spells", "enchantments")) {
            var created = create(path, "entry-" + path, null);
            var drafts = get(ROOT + "/" + path).param("rulesetId", RULESET.toString()).param("draftsOnly", "true");
            assertThat(number(send(drafts, null, 200), "totalElements")).isOne();
            assertThat(created.get("missingFields")).as(path).isInstanceOf(List.class);
            assertThat(((List<?>) created.get("missingFields")).contains("iconAssetId")).isTrue();
            var revision = map(created.get("revision"));
            var content = new HashMap<>(map(created.get("content")));
            content.put("notes", "Reviewed source");
            String draft = draftPath(path, created);
            send(put(draft), Map.of("expectedVersion", 99, "content", content), 409);
            var updated = send(put(draft), Map.of("expectedVersion", revision.get("version"), "content", content), 200);
            assertThat(number(map(updated.get("revision")), "version")).isEqualTo(2);
            send(post(draft + "/publish"), Map.of("expectedVersion", 2), 422);
            content.put("iconAssetId", icon(MediaSemanticType.HERO_HEAD));
            send(put(draft), Map.of("expectedVersion", 2, "content", content), 422);
            mvc.perform(put(draft).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(Map.of("expectedVersion", 2, "content", content))))
                    .andExpect(status().isForbidden());
            send(post(draft + "/discard"), Map.of("expectedVersion", 2), 200);
            assertThat(number(send(drafts, null, 200), "totalElements")).isZero();
            send(put(draft), Map.of("expectedVersion", 3, "content", content), 409);
        }
    }

    @Test
    void descriptionMigrationCleansDraftsAndPublishedDescriptionsRemainReadableAndImmutable() throws Exception {
        category();
        currentWarehouseContext();
        var first = create("items", "published-sword", itemContent(null));
        var second = create("items", "draft-sword", itemContent(null));
        var publishedId = UUID.fromString(map(first.get("revision")).get("id").toString());
        var draftId = UUID.fromString(map(second.get("revision")).get("id").toString());
        String description = "+20 Attack\nApplies \"Frost\" on hit.";
        String imported = "\"" + description + "\"";
        jdbc.sql("UPDATE item.item_translation SET description=? WHERE revision_id IN (?,?)")
                .params(imported, publishedId, draftId).update();
        send(post(draftPath("items", first) + "/publish"), Map.of("expectedVersion", 1), 200);

        var migration = new ClassPathResource("db/migration/V046__unwrap_item_descriptions.sql");
        assertThat(jdbc.sql(migration.getContentAsString(StandardCharsets.UTF_8)).update()).isOne();

        String stored = "SELECT description FROM item.item_translation WHERE revision_id=?";
        assertThat(jdbc.sql(stored).param(draftId).query(String.class).single()).isEqualTo(description);
        assertThat(jdbc.sql(stored).param(publishedId).query(String.class).single()).isEqualTo(imported);
        var view = send(get("/api/wiki/v1/items/" + first.get("id")), null, 200);
        var translations = (List<?>) map(view.get("content")).get("translations");
        assertThat(map(translations.getFirst())).containsEntry("description", description);
        assertThatThrownBy(() -> jdbc.sql("UPDATE item.item_translation SET description='' WHERE revision_id=?")
                .param(publishedId).update()).hasMessageContaining("Published catalog translations are immutable");
    }

    @Test
    void itemRecipesUseStableIdentitiesAndRejectSelfReferencesCyclesAndUnverifiedComponents() throws Exception {
        category();
        var first = create("items", "short-sword", itemContent(null));
        var second = create("items", "long-sword", itemContent(first.get("id")));
        var invalid = itemContent(second.get("id"));
        send(put(draftPath("items", first)), Map.of("expectedVersion", 1, "content", invalid), 422);
        invalid.put("components", List.of(Map.of("itemId", first.get("id"), "quantity", 1)));
        send(put(draftPath("items", first)), Map.of("expectedVersion", 1, "content", invalid), 422);
        invalid.put("recipeStatus", "UNKNOWN");
        send(put(draftPath("items", second)), Map.of("expectedVersion", 1, "content", invalid), 422);
        var detail = send(get(ROOT + "/items/" + second.get("id")), null, 200);
        assertThat(map(detail.get("content")).get("components"))
                .isEqualTo(List.of(Map.of("itemId", first.get("id"), "quantity", 1)));
        var page = send(get(ROOT + "/items").param("q", "long-sword").param("size", "1"), null, 200);
        assertThat(number(page, "totalElements")).isEqualTo(1);
    }

    @Test
    void itemEffectsKeepTheirStatGrantsAndRejectStatsOutsideTheSharedCodes() throws Exception {
        category();
        var created = create("items", "magic-robe", itemContent(null));
        var content = itemContent(null);
        content.put("stats", List.of(Map.of("key", "magic-attack", "value", 120), Map.of("key", "max-health", "value",
                900)));
        content.put("effects", List.of(Map.of("key", "pha-phep", "unique", false, "grants",
                List.of(Map.of("stat", "magic-penetration", "value", 32, "maxValue", 60, "growth", "LEVEL", "cap", 150,
                        "scalings", List.of(Map.of("source", "BONUS_HEALTH", "value", 3, "unit", "%")))))));

        var saved = send(put(draftPath("items", created)), Map.of("expectedVersion", 1, "content", content), 200);

        var effect = map(((List<?>) map(saved.get("content")).get("effects")).getFirst());
        assertThat(effect).containsEntry("key", "pha-phep").containsEntry("activation", "PASSIVE");
        var grant = map(((List<?>) effect.get("grants")).getFirst());
        assertThat(grant).containsEntry("stat", "magic-penetration").containsEntry("growth", "LEVEL")
                .containsEntry("target", "SELF");
        content.put("stats", List.of(Map.of("key", "magicAttack", "value", 120, "unit", "POINT")));
        send(put(draftPath("items", created)), Map.of("expectedVersion", 2, "content", content), 422);
    }

    @Test
    void anUnplacedBaselineCanAcquireAReviewedObservationContextWithoutChangingItsContent() throws Exception {
        var created = send(post(ROOT + "/arcana"), Map.of("code", "unplaced", "rulesetId", RULESET,
                "initialLocale", "vi-VN", "name", "Ngọc chưa đặt mốc", "content", arcanaContent()), 201);
        var revision = map(created.get("revision"));
        assertThat(revision.get("effectiveFromPatchVariantId")).isNull();
        assertThat(((List<?>) created.get("missingFields")).contains("effectiveFromPatchVariantId")).isTrue();
        send(post(draftPath("arcana", created) + "/publish"), Map.of("expectedVersion", 1), 422);
        var placed = send(put(draftPath("arcana", created)), Map.of("expectedVersion", 1,
                "effectiveFromPatchVariantId", VARIANT, "content", created.get("content")), 200);
        assertThat(map(placed.get("revision"))).containsEntry("effectiveFromPatchVariantId", VARIANT.toString());
        assertThat(number(map(placed.get("revision")), "version")).isEqualTo(2);
        assertThat(placed.get("content")).isEqualTo(created.get("content"));
        send(post(draftPath("arcana", created) + "/publish"), Map.of("expectedVersion", 2), 200);
    }

    @Test
    void publicationIsImmutableAndTranslationForkKeepsOldSnapshotAndGameplay() throws Exception {
        var content = arcanaContent();
        var created = create("arcana", "red-attack", content);
        assertThat((List<?>) created.get("missingFields")).isEmpty();
        var published = send(post(draftPath("arcana", created) + "/publish"), Map.of("expectedVersion", 1), 200);
        var drafts = get(ROOT + "/arcana").param("rulesetId", RULESET.toString()).param("draftsOnly", "true");
        assertThat(number(send(drafts, null, 200), "totalElements")).isZero();
        assertThat(map(published.get("revision"))).containsEntry("state", "PUBLISHED");
        send(put(draftPath("arcana", created)), Map.of("expectedVersion", 2, "content", content), 409);
        UUID revision = UUID.fromString(map(created.get("revision")).get("id").toString());
        assertThatThrownBy(() -> jdbc.sql("UPDATE arcana.arcana_translation SET name='Changed' WHERE revision_id=?")
                .param(revision).update())
                .hasMessageContaining("immutable");
        assertThatThrownBy(
                () -> jdbc.sql("UPDATE arcana.arcana_revision SET gameplay='{}' WHERE id=?").param(revision).update())
                .hasMessageContaining("immutable");
        var fork = send(post(ROOT + "/arcana/" + created.get("id") + "/drafts"), Map.of("rulesetId", RULESET,
                "sourceRevisionId", revision, "cause", "TRANSLATION_UPDATE"), 201);
        var workingRows = (List<?>) send(drafts, null, 200).get("items");
        assertThat(workingRows).hasSize(1);
        assertThat(map(map(workingRows.getFirst()).get("revision")).get("id"))
                .isEqualTo(map(fork.get("revision")).get("id"));
        var changedMechanics = new HashMap<>(content);
        changedMechanics.put("tier", 2);
        send(put(draftPath("arcana", fork)), Map.of("expectedVersion", 1, "content", changedMechanics), 422);
        content.put("translations",
                List.of(text("vi-VN", "Ngọc công", "Mô tả gốc"), text("en-US", "Attack", "Attack modifier")));
        send(put(draftPath("arcana", fork)), Map.of("expectedVersion", 1, "content", content), 200);
        var sameValue = new HashMap<>(content);
        sameValue.put("stats", List.of(Map.of("key", "physical-attack", "value", 3.0, "unit", "points")));
        send(put(draftPath("arcana", fork)), Map.of("expectedVersion", 2, "content", sameValue), 200);
        var old = send(get(ROOT + "/arcana/" + created.get("id") + "/revisions/" + revision), null, 200);
        assertThat((List<?>) map(old.get("content")).get("translations")).hasSize(1);
        assertThat(map(old.get("content")).get("stats")).isEqualTo(content.get("stats"));
        Long count = jdbc
                .sql("SELECT jsonb_array_length(gameplay->'translations') FROM arcana.arcana_revision WHERE id=?")
                .param(revision).query(Long.class).single();
        assertThat(count).isZero();
    }

    @Test
    void spellStateTranslationsAndAllRelatedMediaAreRetainedSeparately() throws Exception {
        UUID main = icon(MediaSemanticType.SPELL_ICON), state = icon(MediaSemanticType.SPELL_ICON),
                extra = icon(MediaSemanticType.SPELL_ICON);
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", main);
        content.put("cooldownSeconds", 10);
        content.put("unlockType", "ACCOUNT_CREATION");
        content.put("availability", "AVAILABLE");
        content.put("displayOrder", 0);
        content.put("chargeRechargeSeconds", 45);
        content.put("maxCharges", 2);
        content.put("defaultStateKey", "normal");
        content.put("states", List.of(Map.of("key", "normal", "iconAssetId", state, "translations",
                List.of(text("vi-VN", "Trừng trị thường", "")))));
        content.put("referenceImages", List.of(Map.of("assetId", extra, "notes", "Source variant")));
        content.put("translations", List.of(text("vi-VN", "Trừng trị", "Gây sát thương lên quái"),
                text("en-US", "Punish", "Damage to monsters")));
        var created = create("spells", "punish", content);
        var revision = map(created.get("revision"));
        var detail = send(get(ROOT + "/spells/" + created.get("id") + "/revisions/" + revision.get("id")), null, 200);
        var persisted = map(detail.get("content"));
        assertThat((List<?>) persisted.get("translations")).hasSize(2);
        assertThat((List<?>) map(((List<?>) persisted.get("states")).getFirst()).get("translations")).hasSize(1);
        var gameplay = jdbc.sql("SELECT gameplay::text FROM spell.spell_revision WHERE id=?")
                .param(UUID.fromString(revision.get("id").toString())).query(String.class).single();
        assertThat(gameplay).doesNotContain("Trừng trị", "Punish");
        for (UUID asset : List.of(main, state, extra)) {
            var usage = usageProviders.stream().flatMap(p -> p.findUsages(asset).stream())
                    .filter(u -> u.ownerDomain().equals("SPELL")).toList();
            assertThat(usage).hasSize(1);
            assertThat(usage.getFirst().scope()).isEqualTo(MediaUsageScope.DRAFT);
            assertThat(usageProviders.stream().flatMap(p -> p.findAllUsages().getOrDefault(asset, List.of()).stream())
                    .filter(u -> u.ownerDomain().equals("SPELL")).toList())
                    .usingRecursiveFieldByFieldElementComparatorIgnoringFields("ownerName", "partName")
                    .containsExactlyElementsOf(usage);
        }
    }

    @Test
    void branchesKeepTranslatedSuitabilityAndExpectedVersionsAndUnknownQueryParametersAreRejected() throws Exception {
        UUID icon = icon(MediaSemanticType.ENCHANTMENT_ICON), background = icon(MediaSemanticType.OTHER);
        var body = Map.of("expectedVersion", 0, "displayOrder", 0, "color", "#e8b34c", "iconAssetId", icon,
                "backgroundAssetId", background, "translations", List.of(Map.of("locale", "vi-VN", "name",
                        "Tháp quang minh", "description", "Nhánh ánh sáng", "suitability", "Xạ thủ, pháp sư")));
        var created = send(put(ROOT + "/enchantment-branches/light"), body, 200);
        assertThat(number(created, "version")).isEqualTo(1);
        send(put(ROOT + "/enchantment-branches/light"), body, 409);
        var enchantment = create("enchantments", "contrast",
                Map.of("iconAssetId", icon(MediaSemanticType.ENCHANTMENT_ICON),
                        "branchCode", "light", "tier", 1, "position", 0, "translations",
                        List.of(text("vi-VN", "Tương phản", "Tăng sát thương"))));
        assertThat((List<?>) enchantment.get("missingFields")).isEmpty();
        send(get(ROOT + "/enchantments").param("arbitrary", "x"), null, 400);
        send(get(ROOT + "/enchantments").param("size", "101"), null, 400);
        assertThat(usageProviders.stream().flatMap(p -> p.findUsages(background).stream())
                .filter(u -> u.ownerType().equals("ENCHANTMENT_METADATA"))).hasSize(1);
    }

    private Map<String, Object> arcanaContent() {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", icon(MediaSemanticType.ARCANA_ICON));
        content.put("color", "RED");
        content.put("tier", 3);
        content.put("stats", List.of(Map.of("key", "physical-attack", "value", 3, "unit", "points")));
        content.put("translations", List.of(text("vi-VN", "Ngọc công", "Mô tả gốc")));
        return content;
    }

    @Test
    void archivedSpellsPublishWithoutInventingAPatchAndLaterRecordEvidenceWithoutChangingTheSnapshot()
            throws Exception {
        var content = new HashMap<String, Object>();
        UUID artwork = icon(MediaSemanticType.SPELL_ICON);
        content.put("iconAssetId", artwork);
        content.put("cooldownSeconds", 90);
        content.put("unlockType", "ACCOUNT_CREATION");
        content.put("availability", "REMOVED");
        content.put("legacy", true);
        content.put("translations", List.of(text("vi-VN", "Bất tử", "Thông tin lịch sử đã xác minh")));
        var created = send(post(ROOT + "/spells"), Map.of("code", "legacy-immunity", "rulesetId", RULESET,
                "initialLocale", "vi-VN", "name", "Bất tử", "content", content), 201);
        assertThat((List<?>) created.get("missingFields")).isEmpty();
        var published = send(post(draftPath("spells", created) + "/publish"), Map.of("expectedVersion", 1), 200);
        var publishedRevision = map(send(get(ROOT + "/spells/" + created.get("id")), null, 200).get("revision"));
        assertThat(publishedRevision.get("effectiveFromPatchVariantId")).isNull();
        assertThat(publishedRevision.get("state")).isEqualTo("PUBLISHED");
        assertThat(publishedRevision.get("archived")).isEqualTo(true);
        var timeline = List.of(contexts.variant(VARIANT));
        when(contexts.catalogVariants(null)).thenReturn(timeline);
        var archiveList = get(ROOT + "/spells").param("rulesetId", RULESET.toString())
                .param("patchVariantId", VARIANT.toString()).param("includeUnchanged", "true");
        assertThat(number(send(archiveList, null, 200), "totalElements")).isZero();
        var archiveRows = (List<?>) send(archiveList.param("includeUnscoped", "true"), null, 200).get("items");
        assertThat(archiveRows).hasSize(1);
        assertThat(map(map(archiveRows.getFirst()).get("revision"))).containsEntry("id", publishedRevision.get("id"))
                .containsEntry("archived", true).containsEntry("effectiveFromPatchVariantId", null);
        send(post(ROOT + "/spells/" + created.get("id") + "/drafts"), Map.of("rulesetId", RULESET,
                "sourceRevisionId", publishedRevision.get("id"), "cause", "GAME_PATCH", "effectiveFromPatchVariantId",
                VARIANT), 422);
        var gameplayContext = new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "warehouse-tests", PATCH, "warehouse-tests", VARIANT, 1, Instant.now());
        when(contexts.resolve(eq("VN"), any())).thenReturn(gameplayContext);
        when(contexts.active(any())).thenReturn(List.of(gameplayContext));
        assertThat(number(send(get("/api/wiki/v1/spells"), null, 200), "totalElements")).isZero();
        assertThat(number(send(get("/api/wiki/v1/spells/archived"), null, 200), "totalElements")).isEqualTo(1);
        send(get("/api/wiki/v1/spells/" + created.get("id")), null, 404);
        assertThat(usageProviders.stream().flatMap(p -> p.findUsages(artwork).stream())
                .filter(u -> u.ownerDomain().equals("SPELL")).findFirst().orElseThrow().scope())
                .isEqualTo(MediaUsageScope.HISTORICAL);
        String endpoint = ROOT + "/spells/" + created.get("id") + "/removals";
        var evidence = new HashMap<String, Object>();
        evidence.put("revisionId", publishedRevision.get("id"));
        evidence.put("patchVariantId", VARIANT);
        evidence.put("sourceUrl", "file:///untrusted");
        send(post(endpoint), evidence, 422);
        UUID another = UUID.randomUUID();
        when(contexts.variant(another))
                .thenReturn(new PatchVariantReference(another, PATCH, UUID.randomUUID(), null, 2, true));
        evidence.put("patchVariantId", another);
        evidence.put("sourceUrl", "https://example.com/patch-evidence");
        send(post(endpoint), evidence, 422);
        evidence.put("patchVariantId", VARIANT);
        evidence.put("notes", "Editorial note");
        mvc.perform(post(endpoint).with(jwt().authorities(new SimpleGrantedAuthority("spell:write")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(evidence)))
                .andExpect(status().isForbidden());
        var recorded = send(post(endpoint), evidence, 201);
        assertThat(recorded).containsEntry("patchVariantId", VARIANT.toString());
        send(post(endpoint), evidence, 409);
        var unchanged = send(get(ROOT + "/spells/" + created.get("id")), null, 200);
        assertThat(map(unchanged.get("revision"))).isEqualTo(publishedRevision);
        assertThat(unchanged.get("content")).isEqualTo(published.get("content"));
        String events = mvc.perform(get(ROOT + "/spell-removals").param("patchVariantId", VARIANT.toString())
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(events).contains("REMOVED", "patch-evidence").doesNotContain("Editorial note");
        assertThat(number(send(get("/api/wiki/v1/spells"), null, 200), "totalElements")).isZero();
    }

    @Test
    void aSpellLeavesTheArchiveOnceASnapshotOfItHasAPatch() throws Exception {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", icon(MediaSemanticType.SPELL_ICON));
        content.put("cooldownSeconds", 90);
        content.put("unlockType", "ACCOUNT_CREATION");
        content.put("availability", "REMOVED");
        content.put("legacy", true);
        content.put("translations", List.of(text("vi-VN", "Lá chắn", "Phụ trợ của một mùa")));
        var created = send(post(ROOT + "/spells"), Map.of("code", "season-shield", "rulesetId", RULESET,
                "initialLocale", "vi-VN", "name", "Lá chắn", "content", content), 201);
        send(post(draftPath("spells", created) + "/publish"), Map.of("expectedVersion", 1), 200);
        var context = new GameplayContext(UUID.randomUUID(), "VN", RULESET, "warehouse-tests", PATCH,
                "warehouse-tests", VARIANT, 1, Instant.now());
        when(contexts.resolve(eq("VN"), any())).thenReturn(context);
        assertThat(number(send(get("/api/wiki/v1/spells/archived"), null, 200), "totalElements")).isEqualTo(1);

        jdbc.sql("INSERT INTO spell.spell_revision(id,owner_id,ruleset_id,revision_no,state,version,"
                + "publication_sequence,published_at,cause,effective_from_patch_variant_id,icon_asset_id,gameplay,"
                + "created_at,updated_at,created_by_issuer,created_by_subject,updated_by_issuer,updated_by_subject) "
                + "SELECT gen_random_uuid(),owner_id,ruleset_id,2,state,version,2,published_at,cause,?,icon_asset_id,"
                + "gameplay,created_at,updated_at,created_by_issuer,created_by_subject,updated_by_issuer,"
                + "updated_by_subject FROM spell.spell_revision WHERE owner_id=?")
                .params(VARIANT, UUID.fromString(created.get("id").toString())).update();

        assertThat(number(send(get("/api/wiki/v1/spells/archived"), null, 200), "totalElements")).isZero();
    }

    @Test
    void availableAndArchivedBaselineSpellsCanPublishWithoutPatchAndClearAnIncorrectContext() throws Exception {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", icon(MediaSemanticType.SPELL_ICON));
        content.put("cooldownSeconds", 90);
        content.put("availability", "AVAILABLE");
        content.put("legacy", true);
        content.put("translations", List.of(text("vi-VN", "Phụ trợ", "Mô tả")));
        var created = send(post(ROOT + "/spells"), Map.of("code", "available-unplaced", "rulesetId", RULESET,
                "initialLocale", "vi-VN", "name", "Phụ trợ", "content", content), 201);
        send(post(draftPath("spells", created) + "/publish"), Map.of("expectedVersion", 1), 200);
        content.put("availability", "REMOVED");
        content.put("unlockType", "LEVEL");
        var placed = create("spells", "legacy-placed", content);
        var cleared = send(put(draftPath("spells", placed)),
                Map.of("expectedVersion", 1, "content", content, "clearPatchContext", true), 200);
        assertThat(map(cleared.get("revision")).get("effectiveFromPatchVariantId")).isNull();
        send(post(draftPath("spells", placed) + "/publish"), Map.of("expectedVersion", 2), 200);
        UUID revision = UUID.fromString(map(placed.get("revision")).get("id").toString());
        assertThatThrownBy(
                () -> jdbc.sql("UPDATE spell.spell_revision SET effective_from_patch_variant_id=? WHERE id=?")
                        .params(VARIANT, revision).update())
                .hasMessageContaining("immutable");
        send(put(draftPath("spells", created)), Map.of("expectedVersion", 2, "content", content), 409);
    }

    @Test
    void unknownItemAndSpellBaselinesPublishWithoutInventingHistoryAndEditsInheritTheirContext() throws Exception {
        category();
        currentWarehouseContext();
        for (var path : List.of("items", "spells")) {
            var content = path.equals("items") ? itemContent(null) : availableSpellContent();
            var created = create(path, "unknown-" + path, content);
            send(put(draftPath(path, created)), Map.of("expectedVersion", 1, "content", content,
                    "effectiveFromPatchVariantId", VARIANT, "clearPatchContext", true), 422);
            var cleared = send(put(draftPath(path, created)), Map.of("expectedVersion", 1, "content", content,
                    "clearPatchContext", true), 200);
            assertThat(map(cleared.get("revision")).get("effectiveFromPatchVariantId")).isNull();
            assertThat((List<?>) cleared.get("missingFields")).isEmpty();
            send(post(ROOT + "/" + path + "/" + created.get("id") + "/drafts"), Map.of("rulesetId", RULESET,
                    "sourceRevisionId", map(cleared.get("revision")).get("id"), "cause", "CONTENT_CORRECTION"), 422);
            var published = send(post(draftPath(path, cleared) + "/publish"), Map.of("expectedVersion", 2), 200);
            var revision = map(published.get("revision"));
            assertThat(revision).containsEntry("cause", "DATA_BASELINE");
            assertThat(revision.get("effectiveFromPatchVariantId")).isNull();
            var publicView = send(get("/api/wiki/v1/" + path + "/" + created.get("id")), null, 200);
            assertThat(map(publicView.get("revision")).get("id")).isEqualTo(revision.get("id"));
            if (path.equals("spells")) {
                assertThat(map(publicView.get("revision")).get("archived")).isEqualTo(false);
            }

            String forks = ROOT + "/" + path + "/" + created.get("id") + "/drafts";
            send(post(forks), Map.of("rulesetId", RULESET, "sourceRevisionId", revision.get("id"),
                    "cause", "GAME_PATCH"), 422);
            send(post(forks), Map.of("rulesetId", RULESET, "cause", "CONTENT_CORRECTION"), 400);
            for (var cause : List.of("CONTENT_CORRECTION", "TRANSLATION_UPDATE")) {
                var edit = send(post(forks), Map.of("rulesetId", RULESET, "sourceRevisionId", revision.get("id"),
                        "cause", cause), 201);
                send(put(draftPath(path, edit)), Map.of("expectedVersion", 1, "content", edit.get("content"),
                        "clearPatchContext", true), 422);
                published = send(post(draftPath(path, edit) + "/publish"), Map.of("expectedVersion", 1), 200);
                revision = map(published.get("revision"));
                assertThat(revision).containsEntry("cause", cause);
                assertThat(revision.get("effectiveFromPatchVariantId")).isNull();
            }
            assertThat(catalogChanges(path.equals("items") ? "ITEM" : "SPELL")).isEmpty();
        }
    }

    @Test
    void knownPatchesOutrankUnknownBaselinesAndFutureChangesWaitForTheirPatch() throws Exception {
        category();
        currentWarehouseContext();
        UUID futurePatch = UUID.randomUUID(), futureVariant = UUID.randomUUID();
        jdbc.sql(
                "INSERT INTO patch.game_patch(id,code,created_at,created_by_issuer,created_by_subject) VALUES(?,?,now(),'test','editor')")
                .params(futurePatch, "future-" + futurePatch).update();
        jdbc.sql(
                "INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,published_at,created_at) VALUES(?,?,?,'future',20,'PUBLISHED',now(),now())")
                .params(futureVariant, futurePatch, RULESET).update();
        when(contexts.variant(futureVariant))
                .thenReturn(new PatchVariantReference(futureVariant, futurePatch, RULESET, null, 20, true));
        var timeline = List.of(contexts.variant(VARIANT), contexts.variant(futureVariant));
        when(contexts.catalogVariants(null)).thenReturn(timeline);
        for (var path : List.of("items", "spells")) {
            var body = Map.of("code", "precedence-" + path, "rulesetId", RULESET, "initialLocale", "vi-VN",
                    "name", "Baseline", "content", path.equals("items") ? itemContent(null) : availableSpellContent());
            var created = send(post(ROOT + "/" + path), body, 201);
            var baseline = send(post(draftPath(path, created) + "/publish"), Map.of("expectedVersion", 1), 200);
            var baselineRevision = map(baseline.get("revision"));
            var allAtPatch = get(ROOT + "/" + path).param("rulesetId", RULESET.toString())
                    .param("patchVariantId", VARIANT.toString()).param("includeUnchanged", "true")
                    .param("includeUnscoped", "true");
            var rows = (List<?>) send(allAtPatch, null, 200).get("items");
            assertThat(rows).hasSize(1);
            assertThat(map(map(rows.getFirst()).get("revision"))).containsEntry("id", baselineRevision.get("id"));
            String forks = ROOT + "/" + path + "/" + created.get("id") + "/drafts";
            var changed = send(post(forks), Map.of("rulesetId", RULESET, "sourceRevisionId", baselineRevision.get("id"),
                    "cause", "GAME_PATCH", "effectiveFromPatchVariantId", VARIANT), 201);
            send(put(draftPath(path, changed)), Map.of("expectedVersion", 1, "content", changed.get("content"),
                    "clearPatchContext", true), 422);
            String table = path.equals("items") ? "item.item_revision" : "spell.spell_revision";
            UUID draft = UUID.fromString(map(changed.get("revision")).get("id").toString());
            jdbc.sql("UPDATE " + table + " SET effective_from_patch_variant_id=NULL WHERE id=?").param(draft).update();
            send(post(draftPath(path, changed) + "/publish"), Map.of("expectedVersion", 1), 422);
            jdbc.sql("UPDATE " + table + " SET effective_from_patch_variant_id=? WHERE id=?").params(VARIANT, draft)
                    .update();
            var patched = send(post(draftPath(path, changed) + "/publish"), Map.of("expectedVersion", 1), 200);
            var selected = send(get("/api/wiki/v1/" + path + "/" + created.get("id")), null, 200);
            assertThat(map(selected.get("revision")).get("id")).isEqualTo(map(patched.get("revision")).get("id"));

            var future = send(post(forks),
                    Map.of("rulesetId", RULESET, "sourceRevisionId", map(patched.get("revision")).get("id"),
                            "cause", "GAME_PATCH", "effectiveFromPatchVariantId", futureVariant),
                    201);
            send(post(draftPath(path, future) + "/publish"), Map.of("expectedVersion", 1), 200);
            rows = (List<?>) send(allAtPatch, null, 200).get("items");
            assertThat(rows).hasSize(1);
            assertThat(map(map(rows.getFirst()).get("revision"))).containsEntry("id",
                    map(patched.get("revision")).get("id"));
            selected = send(get("/api/wiki/v1/" + path + "/" + created.get("id")), null, 200);
            assertThat(map(selected.get("revision")).get("id")).isEqualTo(map(patched.get("revision")).get("id"));
            var earlierDraft = send(post(forks),
                    Map.of("rulesetId", RULESET, "sourceRevisionId", map(patched.get("revision")).get("id"),
                            "cause", "TRANSLATION_UPDATE"),
                    201);
            var workingRows = (List<?>) send(
                    get(ROOT + "/" + path).param("rulesetId", RULESET.toString()).param("draftsOnly", "true"),
                    null, 200).get("items");
            assertThat(workingRows).hasSize(1);
            assertThat(map(map(workingRows.getFirst()).get("revision"))).containsEntry("id",
                    map(earlierDraft.get("revision")).get("id")).containsEntry("effectiveFromPatchVariantId",
                            VARIANT.toString());
            send(post(ROOT + "/" + path + "/" + created.get("id") + "/changes"), Map.of("patchVariantId", VARIANT,
                    "fromRevisionId", baselineRevision.get("id"), "toRevisionId",
                    map(patched.get("revision")).get("id"),
                    "kinds", List.of("UPDATED"), "translations",
                    List.of(Map.of("locale", "vi-VN", "text", "Đã xác minh")),
                    "sourceUrl", "https://example.com/verified-patch"), 201);
            assertThat(catalogChanges(path.equals("items") ? "ITEM" : "SPELL")).isNotEmpty();
            assertThat(map(
                    send(get(ROOT + "/" + path + "/" + created.get("id") + "/revisions/" + baselineRevision.get("id")),
                            null, 200)
                            .get("revision"))
                    .get("effectiveFromPatchVariantId")).isNull();
        }
    }

    @Test
    void theTranslationCoverageReadsAnEntryAsReadersHaveItNotAsAPatchToComeLeavesIt() throws Exception {
        category();
        warehouse.openAt(VARIANT, 1);
        UUID later = warehouse.laterVariant();
        var contents = Map.of("items", itemContent(null), "arcana", arcanaContent(), "spells",
                availableSpellContent());
        var current = new HashMap<String, Object>();
        var coming = new HashMap<String, Object>();
        for (var path : contents.keySet()) {
            var entry = create(path, "entry-" + path, contents.get(path));
            warehouse.publish(path, entry);
            var next = send(post(ROOT + "/" + path + "/" + entry.get("id") + "/drafts"),
                    Map.of("rulesetId", RULESET, "sourceRevisionId", map(entry.get("revision")).get("id"), "cause",
                            "GAME_PATCH", "effectiveFromPatchVariantId", later),
                    201);
            warehouse.publish(path, next);
            current.put("entry-" + path, map(entry.get("revision")).get("id"));
            coming.put("entry-" + path, map(next.get("revision")).get("id"));
        }

        assertThat(coveredRevisions()).containsAllEntriesOf(current);
        warehouse.openAt(later, WarehouseFixture.LATER_ORDINAL);
        assertThat(coveredRevisions()).containsAllEntriesOf(coming);
    }

    /** The revision the translation coverage read each entry from, by entry code. */
    private Map<String, Object> coveredRevisions() throws Exception {
        var revisions = new HashMap<String, Object>();
        for (var entry : (List<?>) send(get(ROOT + "/translation-coverage"), null, 200).get("entries")) {
            revisions.put(map(entry).get("ownerCode").toString(), map(entry).get("revisionId"));
        }
        return revisions;
    }

    @Test
    void aRecordedItemChangeShowsTheNameAndIconOfItsNewestCorrection() throws Exception {
        warehouse.category();
        var content = itemContent(null);
        var added = addedInThePatch("redrawn-item", content);
        UUID redrawn = icon(MediaSemanticType.ITEM_ICON);
        content.put("iconAssetId", redrawn);
        content.put("translations", List.of(text("vi-VN", "Kiếm mới", "Tăng công vật lý")));

        var correction = correctionOf(added, content);
        assertThat(map(catalogChanges("ITEM").getFirst())).containsEntry("name", "Kiếm")
                .doesNotContainEntry("iconAssetId", redrawn.toString());
        send(post(draftPath("items", correction) + "/publish"), Map.of("expectedVersion", 2), 200);

        assertThat(catalogChanges("ITEM")).singleElement().satisfies(row -> assertThat(map(row))
                .containsEntry("name", "Kiếm mới").containsEntry("iconAssetId", redrawn.toString())
                .containsEntry("toRevisionId", map(added.get("revision")).get("id")).containsEntry("confirmed", true));
    }

    @Test
    void theShopOfAPatchSellsAnItemWhereItsNewestCorrectionPutsIt() throws Exception {
        warehouse.category();
        var content = itemContent(null);
        var added = addedInThePatch("moved-item", content);
        content.put("shopPositions", List.of(Map.of("categoryCode", "attack", "row", 4, "column", 2)));

        var correction = correctionOf(added, content);
        send(post(draftPath("items", correction) + "/publish"), Map.of("expectedVersion", 2), 200);

        assertThat(shop.ofPatch(RULESET, VARIANT)).containsExactly(Map.entry(
                UUID.fromString(added.get("id").toString()), List.of(new ShopPlace("attack", 4, 2, null))));
    }

    /** A published item with a confirmed record that the patch added it. */
    private Map<String, Object> addedInThePatch(String code, Map<String, Object> content) throws Exception {
        var added = create("items", code, content);
        warehouse.publish("items", added);
        send(post(ROOT + "/items/" + added.get("id") + "/changes"), Map.of("patchVariantId", VARIANT, "toRevisionId",
                map(added.get("revision")).get("id"), "kinds", List.of("ADDED"), "translations",
                List.of(Map.of("locale", "vi-VN", "text", "Trang bị mới")), "sourceUrl",
                "https://example.com/verified-patch"), 201);
        return added;
    }

    /** A saved draft that corrects the published item to {@code content}, at version 2. */
    private Map<String, Object> correctionOf(Map<String, Object> item, Map<String, Object> content) throws Exception {
        var correction = send(post(ROOT + "/items/" + item.get("id") + "/drafts"), Map.of("rulesetId", RULESET,
                "sourceRevisionId", map(item.get("revision")).get("id"), "cause", "CONTENT_CORRECTION"), 201);
        send(put(draftPath("items", correction)), Map.of("expectedVersion", 1, "content", content), 200);
        return correction;
    }

    private void currentWarehouseContext() {
        warehouse.currentContext();
    }

    @Test
    void theRecordedChangeOfATestBuildIsReplacedUntilAMarketGetsTheBuild() throws Exception {
        var contents = contentOfEveryCatalog();
        UUID build = warehouse.laterVariant();
        when(contexts.isTestBuildNotOut(build)).thenReturn(true);
        jdbc.sql("UPDATE patch.patch_variant SET test_opened_on='2026-12-03' WHERE id=?").param(build).update();
        var tables = Map.of("items", "item.item", "arcana", "arcana.arcana", "spells", "spell.spell", "enchantments",
                "enchantment.enchantment");
        for (var path : contents.keySet()) {
            var entry = create(path, "tested-" + path, contents.get(path));
            warehouse.publish(path, entry);
            var first = forTheBuild(path, entry, entry, build);
            var recorded = send(post(ROOT + "/" + path + "/" + entry.get("id") + "/changes"),
                    changeOf(build, entry, first, "180 → 150"), 201);

            var second = forTheBuild(path, entry, first, build);
            var replaced = send(post(ROOT + "/" + path + "/" + entry.get("id") + "/changes"),
                    changeOf(build, entry, second, "180 → 160"), 201);
            assertThat(replaced).isEqualTo(recorded);
            assertThat(catalogChanges(tables.get(path).split("\\.")[1].toUpperCase(Locale.ROOT)).stream()
                    .map(WarehouseCatalogIntegrationTest::map)
                    .filter(row -> row.get("patchVariantId").equals(build.toString()))).singleElement()
                    .satisfies(row -> assertThat(row).containsEntry("summary", "180 → 160")
                            .containsEntry("toRevisionId", map(second.get("revision")).get("id")));

            when(contexts.isTestBuildNotOut(build)).thenReturn(false);
            send(post(ROOT + "/" + path + "/" + entry.get("id") + "/changes"),
                    changeOf(build, entry, second, "180 → 170"), 409);
            when(contexts.isTestBuildNotOut(build)).thenReturn(true);

            // The database keeps the rule by itself once a market has the build.
            UUID release = UUID.randomUUID();
            jdbc.sql("INSERT INTO patch.patch_release(id,patch_variant_id,region_id,effective_at,created_at) "
                    + "SELECT ?,?,id,'2000-01-01',now() FROM patch.region WHERE code='VN'").params(release, build)
                    .update();
            assertThatThrownBy(() -> jdbc.sql("UPDATE " + tables.get(path)
                    + "_patch_change_set SET source_url='https://example.com/other' WHERE id=?")
                    .param(UUID.fromString((String) recorded.get("id"))).update()).hasMessageContaining("immutable");
            jdbc.sql("DELETE FROM patch.patch_release WHERE id=?").param(release).update();
        }
    }

    @Test
    void aRemovalNamesItsEntryInTheLanguagesPublishedAfterTheSnapshotItPointsAt() throws Exception {
        var contents = contentOfEveryCatalog();
        UUID removal = warehouse.laterVariant();
        for (var path : contents.keySet()) {
            var entry = create(path, "gone-" + path, contents.get(path));
            warehouse.publish(path, entry);
            send(post(ROOT + "/" + path + "/" + entry.get("id") + "/changes"), Map.of("patchVariantId", removal,
                    "toRevisionId", map(entry.get("revision")).get("id"), "kinds", List.of("REMOVED"), "translations",
                    List.of(Map.of("locale", "vi-VN", "text", "Bị gỡ")), "sourceUrl", "https://example.com/removal"),
                    201);
            assertThat(nameInPatch(entry, removal, "zh-TW")).isEqualTo(nameInPatch(entry, removal, "vi-VN"));

            var words = send(post(ROOT + "/" + path + "/" + entry.get("id") + "/drafts"), Map.of("rulesetId", RULESET,
                    "sourceRevisionId", map(entry.get("revision")).get("id"), "cause", "TRANSLATION_UPDATE"), 201);
            var content = new HashMap<>(contents.get(path));
            var translations = new ArrayList<Object>((List<?>) content.get("translations"));
            translations.add(text("zh-TW", "已移除", "說明"));
            content.put("translations", translations);
            send(put(draftPath(path, words)), Map.of("expectedVersion", 1, "content", content), 200);
            send(post(draftPath(path, words) + "/publish"), Map.of("expectedVersion", 2), 200);

            assertThat(nameInPatch(entry, removal, "zh-TW")).isEqualTo("已移除");
        }
    }

    /** What the changes of a patch call an entry in a language. */
    private String nameInPatch(Map<String, Object> entry, UUID patchVariant, String locale) {
        return changeProviders.stream().flatMap(provider -> provider.changes(RULESET, patchVariant, locale).stream())
                .filter(change -> change.ownerId().toString().equals(entry.get("id"))).findFirst().orElseThrow()
                .name();
    }

    /** One complete content for each catalog, by its path, with the category and branch they name. */
    private Map<String, Map<String, Object>> contentOfEveryCatalog() throws Exception {
        warehouse.category();
        send(put(ROOT + "/enchantment-branches/forest"), Map.of("expectedVersion", 0, "displayOrder", 0,
                "translations", List.of(text("vi-VN", "Forest", "Source"))), 200);
        var enchantment = Map.<String, Object>of("branchCode", "forest", "tier", 1, "position", 0, "iconAssetId",
                icon(MediaSemanticType.ENCHANTMENT_ICON), "translations", List.of(text("vi-VN", "Phù hiệu", "Mô tả")));
        return Map.of("items", itemContent(null), "arcana", arcanaContent(), "spells", availableSpellContent(),
                "enchantments", enchantment);
    }

    /** A published snapshot of the entry as the build has it, made from the snapshot {@code source} holds. */
    private Map<String, Object> forTheBuild(String path, Map<String, Object> entry, Map<String, Object> source,
            UUID build) throws Exception {
        var next = send(post(ROOT + "/" + path + "/" + entry.get("id") + "/drafts"),
                Map.of("rulesetId", RULESET, "sourceRevisionId", map(source.get("revision")).get("id"), "cause",
                        "GAME_PATCH", "effectiveFromPatchVariantId", build),
                201);
        warehouse.publish(path, next);
        return next;
    }

    private static Map<String, Object> changeOf(UUID variant, Map<String, Object> from, Map<String, Object> to,
            String summary) {
        return Map.of("patchVariantId", variant, "fromRevisionId", map(from.get("revision")).get("id"),
                "toRevisionId", map(to.get("revision")).get("id"), "kinds", List.of("BALANCE"), "translations",
                List.of(Map.of("locale", "vi-VN", "text", summary)), "sourceUrl", "https://example.com/test-build");
    }

    private Map<String, Object> availableSpellContent() {
        return Map.of("iconAssetId", icon(MediaSemanticType.SPELL_ICON), "cooldownSeconds", 30,
                "unlockType", "ACCOUNT_CREATION", "availability", "AVAILABLE", "legacy", false,
                "translations", List.of(text("vi-VN", "Phụ trợ", "Mô tả đã xác minh")));
    }

    private List<?> catalogChanges(String domain) throws Exception {
        var response = mvc
                .perform(get(ROOT + "/catalog-changes").param("rulesetId", RULESET.toString()).param("domain", domain)
                        .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readValue(response, List.class);
    }

    @Test
    void branchOrderingIsAtomicVersionedAndPreservesMetadataTranslations() throws Exception {
        var first = send(put(ROOT + "/enchantment-branches/first"), Map.of("expectedVersion", 0,
                "displayOrder", 0, "color", "#65b979", "translations", List.of(text("vi-VN", "First", "Source"))), 200);
        var second = send(put(ROOT + "/enchantment-branches/second"), Map.of("expectedVersion", 0,
                "displayOrder", 1, "translations", List.of(text("vi-VN", "Second", "Source"))), 200);
        var stale = Map.of("entries", List.of(Map.of("code", "second", "expectedVersion", 1),
                Map.of("code", "first", "expectedVersion", 99)));
        send(put(ROOT + "/enchantment-branches/order"), stale, 409);
        assertThat(jdbc.sql("SELECT display_order FROM enchantment.enchantment_branch WHERE code='second'")
                .query(Integer.class).single()).isEqualTo(1);
        send(put(ROOT + "/enchantment-branches/order"), Map.of("entries",
                List.of(Map.of("code", "second", "expectedVersion", 1))), 409);
        var body = Map.of("entries", List.of(Map.of("code", "second", "expectedVersion", 1),
                Map.of("code", "first", "expectedVersion", 1)));
        var ordered = reorder("/enchantment-branches/order", body);
        assertThat(ordered.stream().map(row -> row.get("code"))).containsExactly("second", "first");
        assertThat(ordered.get(1)).containsEntry("displayOrder", 1).containsEntry("version", 2)
                .containsEntry("color", first.get("color")).containsEntry("translations", first.get("translations"));
        assertThat(ordered.get(0).get("translations")).isEqualTo(second.get("translations"));
        mvc.perform(put(ROOT + "/enchantment-branches/order")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void tierOrderingValidatesAllDraftsBeforeWritingAndKeepsOtherTiersAndContentIntact() throws Exception {
        send(put(ROOT + "/enchantment-branches/forest"), Map.of("expectedVersion", 0, "displayOrder", 0,
                "translations", List.of(text("vi-VN", "Forest", "Source"))), 200);
        var content = new HashMap<String, Object>();
        content.put("branchCode", "forest");
        content.put("tier", 1);
        content.put("position", 0);
        content.put("iconAssetId", icon(MediaSemanticType.ENCHANTMENT_ICON));
        content.put("translations",
                List.of(text("vi-VN", "First", "Description"), text("en-US", "First", "Description")));
        content.put("notes", "Keep evidence");
        var first = create("enchantments", "first", content);
        content.put("position", 1);
        var second = create("enchantments", "second", content);
        content.put("tier", 2);
        var otherTier = create("enchantments", "other-tier", content);
        var otherTierBefore = send(get(ROOT + "/enchantments/" + otherTier.get("id")), null, 200);
        var body = new HashMap<String, Object>();
        body.put("rulesetId", RULESET);
        body.put("branchCode", "forest");
        body.put("tier", 1);
        body.put("entries", List.of(orderNode(second, 1), orderNode(first, 99)));
        send(put(ROOT + "/enchantments/order"), body, 409);
        var before = send(get(ROOT + "/enchantments/" + second.get("id")), null, 200);
        assertThat(map(before.get("content")).get("position")).isEqualTo(1);
        assertThat(map(before.get("revision")).get("version")).isEqualTo(1);
        body.put("entries", List.of(orderNode(second, 1), orderNode(otherTier, 1)));
        send(put(ROOT + "/enchantments/order"), body, 409);
        body.put("entries", List.of(orderNode(second, 1), orderNode(second, 1)));
        send(put(ROOT + "/enchantments/order"), body, 422);
        body.put("entries", List.of(orderNode(second, 1), orderNode(first, 1)));
        var ordered = reorder("/enchantments/order", body);
        assertThat(map(ordered.get(0).get("content")).get("position")).isEqualTo(0);
        assertThat(map(ordered.get(1).get("content")).get("position")).isEqualTo(1);
        assertThat(map(ordered.get(0).get("content"))).containsEntry("notes", "Keep evidence")
                .containsEntry("translations", map(second.get("content")).get("translations"))
                .containsEntry("iconAssetId", map(second.get("content")).get("iconAssetId"));
        assertThat(send(get(ROOT + "/enchantments/" + otherTier.get("id")), null, 200)).isEqualTo(otherTierBefore);
        send(post(draftPath("enchantments", first) + "/publish"), Map.of("expectedVersion", 2), 200);
        body.put("entries", List.of(orderNode(first, 3), orderNode(second, 2)));
        send(put(ROOT + "/enchantments/order"), body, 409);
        assertThat(map(send(get(ROOT + "/enchantments/" + second.get("id")), null, 200).get("content")))
                .containsEntry("position", 0);
        mvc.perform(
                put(ROOT + "/enchantments/order").with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isForbidden());
    }

    @Test
    void enchantmentScopeUsesRecordedHistoryBeforeSearchAndPaginationWithoutFutureSnapshotLeaks() throws Exception {
        UUID season3 = UUID.randomUUID(), season4 = UUID.randomUUID(), september = UUID.randomUUID(),
                october = UUID.randomUUID();
        UUID septemberPatch = UUID.randomUUID(), octoberPatch = UUID.randomUUID();
        jdbc.sql(
                "INSERT INTO patch.game_patch(id,code,created_at,created_by_issuer,created_by_subject) VALUES(?,?,now(),'test','editor'),(?,?,now(),'test','editor')")
                .params(septemberPatch, septemberPatch.toString(), octoberPatch, octoberPatch.toString()).update();
        jdbc.sql(
                "INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,published_at,created_at) VALUES(?,?,?,'september',2,'PUBLISHED',now(),now()),(?,?,?,'october',3,'PUBLISHED',now(),now())")
                .params(september, septemberPatch, RULESET, october, octoberPatch, RULESET).update();
        var s3 = new PatchVariantReference(VARIANT, PATCH, RULESET, season3, 1, true);
        var s4 = new PatchVariantReference(september, septemberPatch, RULESET, season4, 2, true);
        var later = new PatchVariantReference(october, octoberPatch, RULESET, season4, 3, true);
        when(contexts.variant(VARIANT)).thenReturn(s3);
        when(contexts.variant(september)).thenReturn(s4);
        when(contexts.variant(october)).thenReturn(later);
        when(contexts.catalogVariants(null)).thenReturn(List.of(s3, s4, later));
        when(contexts.catalogVariants(season3)).thenReturn(List.of(s3));
        when(contexts.catalogVariants(season4)).thenReturn(List.of(s4, later));
        send(put(ROOT + "/enchantment-branches/forest"), Map.of("expectedVersion", 0, "displayOrder", 0,
                "translations", List.of(text("vi-VN", "Forest", "Source"))), 200);
        var content = new HashMap<String, Object>();
        content.put("branchCode", "forest");
        content.put("tier", 2);
        content.put("position", 0);
        content.put("iconAssetId", icon(MediaSemanticType.ENCHANTMENT_ICON));
        content.put("translations", List.of(text("vi-VN", "Existing", "S3 description")));
        var existing = create("enchantments", "existing", content);
        var first = send(post(draftPath("enchantments", existing) + "/publish"), Map.of("expectedVersion", 1), 200);
        content.put("translations", List.of(text("vi-VN", "New addition", "S4 addition")));
        var addition = send(post(ROOT + "/enchantments"), Map.of("code", "new-addition", "rulesetId", RULESET,
                "initialLocale", "vi-VN", "name", "New addition", "content", content, "effectiveFromPatchVariantId",
                september), 201);
        send(post(draftPath("enchantments", addition) + "/publish"), Map.of("expectedVersion", 1), 200);
        var changed = send(post(ROOT + "/enchantments/" + existing.get("id") + "/drafts"), Map.of("rulesetId", RULESET,
                "sourceRevisionId", map(first.get("revision")).get("id"), "cause", "GAME_PATCH",
                "effectiveFromPatchVariantId", september), 201);
        content.put("translations", List.of(text("vi-VN", "Existing", "September description")));
        send(put(draftPath("enchantments", changed)), Map.of("expectedVersion", 1, "content", content), 200);
        var changedPublished = send(post(draftPath("enchantments", changed) + "/publish"), Map.of("expectedVersion", 2),
                200);
        var future = send(post(ROOT + "/enchantments/" + existing.get("id") + "/drafts"), Map.of("rulesetId", RULESET,
                "sourceRevisionId", map(changedPublished.get("revision")).get("id"), "cause", "GAME_PATCH",
                "effectiveFromPatchVariantId", october), 201);
        content.put("translations", List.of(text("vi-VN", "Existing", "October description")));
        send(put(draftPath("enchantments", future)), Map.of("expectedVersion", 1, "content", content), 200);
        send(post(draftPath("enchantments", future) + "/publish"), Map.of("expectedVersion", 2), 200);
        var s3Page = send(get(ROOT + "/enchantments").param("rulesetId", RULESET.toString()).param("seasonId",
                season3.toString()), null, 200);
        assertThat(number(s3Page, "totalElements")).isEqualTo(1);
        assertThat(s3Page.toString()).contains("S3 description").doesNotContain("October description", "S4 addition");
        var septemberPage = send(get(ROOT + "/enchantments").param("rulesetId", RULESET.toString())
                .param("seasonId", season4.toString()).param("patchVariantId", september.toString()).param("size", "1"),
                null, 200);
        assertThat(number(septemberPage, "totalElements")).isEqualTo(2);
        assertThat((List<?>) septemberPage.get("items")).hasSize(1);
        assertThat(septemberPage.toString()).contains("September description").doesNotContain("October description");
        var searched = send(
                get(ROOT + "/enchantments").param("patchVariantId", september.toString()).param("q", "new-addition"),
                null, 200);
        assertThat(number(searched, "totalElements")).isEqualTo(1);
        assertThat(searched.toString()).contains("S4 addition");
        assertThat(number(send(get(ROOT + "/enchantments").param("seasonId", season4.toString()), null, 200),
                "totalElements")).isEqualTo(2);
        assertThat(number(send(get(ROOT + "/enchantments").param("patchVariantId", october.toString()), null, 200),
                "totalElements")).isEqualTo(1);
        send(get(ROOT + "/enchantments").param("seasonId", season3.toString()).param("patchVariantId",
                september.toString()), null, 400);
        var inherited = send(get(ROOT + "/enchantments").param("patchVariantId", october.toString())
                .param("includeUnchanged", "true"), null, 200);
        assertThat(number(inherited, "totalElements")).isEqualTo(2);
        assertThat(inherited.toString()).contains("October description", "S4 addition");
        var earlierSnapshot = send(get(ROOT + "/enchantments").param("patchVariantId", VARIANT.toString())
                .param("includeUnchanged", "true"), null, 200);
        assertThat(number(earlierSnapshot, "totalElements")).isEqualTo(1);
        assertThat(earlierSnapshot.toString()).contains("S3 description").doesNotContain("S4 addition",
                "October description");
        var septemberSnapshot = send(get(ROOT + "/enchantments").param("patchVariantId", september.toString())
                .param("includeUnchanged", "true"), null, 200);
        assertThat(number(septemberSnapshot, "totalElements")).isEqualTo(2);
        assertThat(septemberSnapshot.toString()).doesNotContain("October description");
        String reviewPath = ROOT + "/patch-variants/" + VARIANT + "/data-review";
        assertThat(send(put(reviewPath), Map.of("state", "COMPLETE", "expectedVersion", 0), 200))
                .containsEntry("state", "COMPLETE").containsEntry("version", 1);
        send(put(reviewPath), Map.of("state", "COMPLETE", "expectedVersion", 0), 409);
        mvc.perform(put(reviewPath).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read")))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("state", "IN_PROGRESS", "expectedVersion", 1))))
                .andExpect(status().isForbidden());

        var correction = send(post(ROOT + "/enchantments/" + existing.get("id") + "/drafts"),
                Map.of("rulesetId", RULESET,
                        "sourceRevisionId", map(first.get("revision")).get("id"), "cause", "CONTENT_CORRECTION"),
                201);
        content.put("translations", List.of(text("vi-VN", "Existing", "Corrected S3 description")));
        send(put(draftPath("enchantments", correction)), Map.of("expectedVersion", 1, "content", content), 200);
        send(post(draftPath("enchantments", correction) + "/publish"), Map.of("expectedVersion", 2), 200);
        assertThat(send(get(ROOT + "/enchantments").param("seasonId", season3.toString()), null, 200).toString())
                .contains("Corrected S3 description").doesNotContain("October description");
        assertThat(jdbc.sql("SELECT state FROM patch.patch_data_review WHERE patch_variant_id=?")
                .param(VARIANT).query(String.class).single()).isEqualTo("COMPLETE");
        var newBaseline = create("arcana", "reopens-review", arcanaContent());
        send(post(draftPath("arcana", newBaseline) + "/publish"), Map.of("expectedVersion", 1), 200);
        assertThat(jdbc.sql("SELECT state FROM patch.patch_data_review WHERE patch_variant_id=?")
                .param(VARIANT).query(String.class).single()).isEqualTo("IN_PROGRESS");

        assertThat(send(get(ROOT + "/enchantments"), null, 200).toString()).contains("October description",
                "S4 addition");
    }

    @Test
    void confirmedChangesSeparateBaselineFromAdditionsValidateSourcesAndProtectHistory() throws Exception {
        var value = create("arcana", "observed", arcanaContent());
        var published = send(post(draftPath("arcana", value) + "/publish"), Map.of("expectedVersion", 1), 200);
        UUID revision = UUID.fromString((String) map(published.get("revision")).get("id"));
        String url = ROOT + "/catalog-changes?rulesetId=" + RULESET + "&domain=ARCANA&locale=en-US";
        var initial = json
                .readValue(mvc.perform(get(url).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), List.class);
        assertThat(map(initial.getFirst())).containsEntry("confirmed", false).containsEntry("kinds",
                List.of("DATA_BASELINE"));
        var body = new HashMap<String, Object>();
        body.put("patchVariantId", VARIANT);
        body.put("toRevisionId", revision);
        body.put("kinds", List.of("ADDED"));
        body.put("translations",
                List.of(Map.of("locale", "vi-VN", "text", "Được bổ sung"), Map.of("locale", "en-US", "text", "Added")));
        body.put("sourceUrl", "https://example.com/verified");
        String path = ROOT + "/arcana/" + value.get("id") + "/changes";
        var invalid = new HashMap<>(body);
        invalid.put("sourceUrl", "javascript:invalid");
        send(post(path), invalid, 422);
        invalid = new HashMap<>(body);
        invalid.put("kinds", List.of("BUFF"));
        send(post(path), invalid, 422);
        mvc.perform(post(path).with(jwt().authorities(new SimpleGrantedAuthority("arcana:publish")))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body))).andExpect(status().isForbidden());
        var fact = send(post(path), body, 201);
        send(post(path), body, 409);
        var rows = json
                .readValue(mvc.perform(get(url).with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), List.class);
        assertThat(rows).hasSize(1);
        assertThat(map(rows.getFirst())).containsEntry("summary", "Added").containsEntry("confirmed", true)
                .containsEntry("kinds", List.of("ADDED"));
        assertThatThrownBy(() -> jdbc
                .sql("UPDATE arcana.arcana_patch_change_set SET source_url='https://example.com/other' WHERE id=?")
                .param(UUID.fromString((String) fact.get("id"))).update()).hasMessageContaining("immutable");
        UUID removalPatch = UUID.randomUUID();
        UUID removalVariant = UUID.randomUUID();
        jdbc.sql(
                "INSERT INTO patch.game_patch(id,code,created_at,created_by_issuer,created_by_subject) VALUES(?,?,now(),'test','editor')")
                .params(removalPatch, "removal-" + removalPatch).update();
        jdbc.sql(
                "INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,published_at,created_at) VALUES(?,?,?,'standard',99,'PUBLISHED',now(),now())")
                .params(removalVariant, removalPatch, RULESET).update();
        var removedContext = new PatchVariantReference(removalVariant, removalPatch, RULESET, null, 99, true);
        when(contexts.variant(removalVariant)).thenReturn(removedContext);
        var baselineContext = contexts.variant(VARIANT);
        when(contexts.catalogVariants(null)).thenReturn(List.of(baselineContext, removedContext));
        var removal = new HashMap<>(body);
        removal.put("patchVariantId", removalVariant);
        removal.put("kinds", List.of("REMOVED"));
        send(post(path), removal, 201);
        var removalScope = send(get(ROOT + "/arcana").param("rulesetId", RULESET.toString())
                .param("patchVariantId", removalVariant.toString()), null, 200);
        assertThat(number(removalScope, "totalElements")).isEqualTo(1);
        when(contexts.resolve(eq("VN"), any())).thenReturn(new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "warehouse-tests", removalPatch, "removal", removalVariant, 99, Instant.now()));
        var publicRemoved = send(get("/api/wiki/v1/arcana"), null, 200);
        assertThat(number(publicRemoved, "totalElements")).isZero();
        when(contexts.resolve(eq("VN"), any())).thenReturn(new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "warehouse-tests", PATCH, "baseline", VARIANT, 1, Instant.now()));
        assertThat(number(send(get("/api/wiki/v1/arcana"), null, 200), "totalElements")).isEqualTo(1);
        send(get(ROOT + "/arcana").param("rulesetId", RULESET.toString()).param("patchVariantId", VARIANT.toString()),
                null, 200);
    }

    @Test
    void anEntryTheGameRemovedStaysReadableWithThePatchThatRemovedIt() throws Exception {
        var value = create("arcana", "retired-stone", arcanaContent());
        var published = send(post(draftPath("arcana", value) + "/publish"), Map.of("expectedVersion", 1), 200);
        UUID removalPatch = UUID.randomUUID();
        UUID removalVariant = UUID.randomUUID();
        jdbc.sql(
                "INSERT INTO patch.game_patch(id,code,created_at,created_by_issuer,created_by_subject) VALUES(?,?,now(),'test','editor')")
                .params(removalPatch, "removal-" + removalPatch).update();
        jdbc.sql(
                "INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,published_at,created_at) VALUES(?,?,?,'standard',98,'PUBLISHED',now(),now())")
                .params(removalVariant, removalPatch, RULESET).update();
        when(contexts.variant(removalVariant))
                .thenReturn(new PatchVariantReference(removalVariant, removalPatch, RULESET, null, 98, true));
        when(contexts.patchCode(removalVariant)).thenReturn("2021-07-06");
        var removal = new HashMap<String, Object>();
        removal.put("patchVariantId", removalVariant);
        removal.put("toRevisionId", map(published.get("revision")).get("id"));
        removal.put("kinds", List.of("REMOVED"));
        removal.put("translations", List.of(Map.of("locale", "vi-VN", "text", "Bị loại khỏi game")));
        removal.put("sourceUrl", "https://example.com/removal");
        send(post(ROOT + "/arcana/" + value.get("id") + "/changes"), removal, 201);

        when(contexts.resolve(eq("VN"), any())).thenReturn(new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "warehouse-tests", removalPatch, "removal", removalVariant, 98, Instant.now()));
        var rows = (List<?>) send(get("/api/wiki/v1/arcana/removed"), null, 200).get("items");
        assertThat(rows).hasSize(1);
        assertThat(map(rows.getFirst())).containsEntry("removedInPatchVariantId", removalVariant.toString())
                .containsEntry("removedInPatchCode", "2021-07-06");
        assertThat(map(map(rows.getFirst()).get("entry"))).containsEntry("code", "retired-stone");

        when(contexts.resolve(eq("VN"), any())).thenReturn(new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "warehouse-tests", PATCH, "baseline", VARIANT, 1, Instant.now()));
        assertThat(number(send(get("/api/wiki/v1/arcana/removed"), null, 200), "totalElements")).isZero();
    }

    @Test
    void anOldIconShowsAtOnceOncePublishedAndCountsAsAUseOfItsPicture() throws Exception {
        category();
        currentWarehouseContext();
        var sword = create("items", "short-sword", itemContent(null));
        String endpoint = ROOT + "/items/" + sword.get("id") + "/old-icons";
        UUID first = icon(MediaSemanticType.ITEM_ICON);
        UUID second = icon(MediaSemanticType.ITEM_ICON);
        when(media.findAll(any())).thenAnswer(call -> call.<Collection<UUID>>getArgument(0).stream()
                .map(media::find).flatMap(Optional::stream)
                .collect(Collectors.toMap(MediaAssetReference::assetId, asset -> asset)));

        assertThat((List<?>) send(get(endpoint), null, 200).get("assetIds")).isEmpty();
        send(put(endpoint + "/" + icon(MediaSemanticType.SPELL_ICON)), null, 422);
        send(put(endpoint + "/" + UUID.randomUUID()), null, 422);
        send(put(ROOT + "/items/" + UUID.randomUUID() + "/old-icons/" + first), null, 404);
        mvc.perform(put(endpoint + "/" + first).with(jwt().authorities(new SimpleGrantedAuthority("item:write"))))
                .andExpect(status().isForbidden());
        send(put(endpoint + "/" + first), null, 200);
        send(put(endpoint + "/" + second), null, 200);
        var kept = send(put(endpoint + "/" + first), null, 200);
        assertThat((List<?>) kept.get("assetIds")).isEqualTo(List.of(first.toString(), second.toString()));

        assertThat((List<?>) send(get("/api/wiki/v1/items/old-icons"), null, 200).get("items")).isEmpty();
        send(post(draftPath("items", sword) + "/publish"), Map.of("expectedVersion", 1), 200);
        var looks = (List<?>) send(get("/api/wiki/v1/items/old-icons"), null, 200).get("items");
        assertThat(looks).hasSize(1);
        assertThat(map(looks.getFirst())).containsEntry("itemId", sword.get("id"));
        assertThat((List<?>) map(looks.getFirst()).get("images"))
                .extracting(image -> map(image).get("assetId"))
                .isEqualTo(List.of(first.toString(), second.toString()));
        send(get("/api/wiki/v1/items/old-icons").param("region", "VN"), null, 400);

        assertThat(usageProviders.stream().flatMap(provider -> provider.findUsages(first).stream()))
                .singleElement().satisfies(usage -> {
                    assertThat(usage.propertyRole()).isEqualTo("OLD_ICON");
                    assertThat(usage.ownerId()).hasToString(sword.get("id").toString());
                    assertThat(usage.scope()).isEqualTo(MediaUsageScope.CURRENT);
                });
        assertThat(usageProviders.stream().map(provider -> provider.findAllUsages().getOrDefault(second, List.of()))
                .flatMap(List::stream)).hasSize(1);

        send(delete(endpoint + "/" + first), null, 200);
        var left = send(delete(endpoint + "/" + first), null, 200);
        assertThat((List<?>) left.get("assetIds")).isEqualTo(List.of(second.toString()));
        assertThat(usageProviders.stream().flatMap(provider -> provider.findUsages(first).stream())).isEmpty();
    }

    @Test
    void anItemRemovedBeforeTheFirstPatchIsArchivedWithoutInventingAPatch() throws Exception {
        category();
        var created = send(post(ROOT + "/items"), Map.of("code", "old-shield", "rulesetId", RULESET, "initialLocale",
                "vi-VN", "name", "Kiếm", "content", itemContent(null)), 201);
        var published = send(post(draftPath("items", created) + "/publish"), Map.of("expectedVersion", 1), 200);
        var kept = create("items", "kept-sword", itemContent(null));
        var keptPublished = send(post(draftPath("items", kept) + "/publish"), Map.of("expectedVersion", 1), 200);
        when(contexts.resolve(eq("VN"), any())).thenReturn(new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "warehouse-tests", PATCH, "baseline", VARIANT, 1, Instant.now()));

        var removal = new HashMap<String, Object>();
        removal.put("toRevisionId", map(published.get("revision")).get("id"));
        removal.put("kinds", List.of("REMOVED"));
        removal.put("translations", List.of(Map.of("locale", "vi-VN", "text", "Bị loại năm 2018")));
        removal.put("sourceUrl", "not a link");
        String changes = ROOT + "/items/" + created.get("id") + "/changes";
        send(post(changes), removal, 422);
        removal.put("sourceUrl", "https://example.com/old-items");
        send(post(changes), removal, 201);
        send(post(changes), removal, 409);

        // An item a patch knows was in the game at that patch, so its removal has to name one.
        removal.put("toRevisionId", map(keptPublished.get("revision")).get("id"));
        send(post(ROOT + "/items/" + kept.get("id") + "/changes"), removal, 422);

        var rows = (List<?>) send(get("/api/wiki/v1/items/archived"), null, 200).get("items");
        assertThat(rows).hasSize(1);
        assertThat(map(rows.getFirst())).containsEntry("removalSummary", "Bị loại năm 2018");
        assertThat(map(map(rows.getFirst()).get("entry"))).containsEntry("code", "old-shield");
        assertThat(number(send(get("/api/wiki/v1/items/removed"), null, 200), "totalElements")).isZero();
        assertThat(number(send(get("/api/wiki/v1/items"), null, 200), "totalElements")).isEqualTo(1);
        send(get("/api/wiki/v1/items/" + created.get("id")), null, 404);

        String log = mvc.perform(get(ROOT + "/catalog-changes?rulesetId=" + RULESET + "&domain=ITEM&locale=vi-VN")
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(log).contains("kept-sword").doesNotContain("old-shield");
    }

    private Map<String, Object> orderNode(Map<String, Object> entry, long version) {
        return Map.of("id", entry.get("id"), "revisionId", map(entry.get("revision")).get("id"), "expectedVersion",
                version);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> reorder(String path, Object body) throws Exception {
        String response = mvc.perform(put(ROOT + path)
                .with(jwt().jwt(token -> token.issuer("https://test.example/issuer").subject("editor"))
                        .authorities(new SimpleGrantedAuthority("catalog:read"),
                                new SimpleGrantedAuthority("enchantment:write")))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readValue(response, List.class);
    }

    private Map<String, Object> itemContent(Object component) {
        var content = new HashMap<String, Object>();
        content.put("iconAssetId", icon(MediaSemanticType.ITEM_ICON));
        content.put("tier", component == null ? 1 : 2);
        content.put("price", component == null ? 250 : 910);
        content.put("categoryCode", "attack");
        content.put("shopPositions",
                List.of(Map.of("categoryCode", "attack", "row", 0, "column", component == null ? 0 : 1)));
        content.put("recipeStatus", component == null ? "NONE" : "VERIFIED");
        content.put("components", component == null ? List.of() : List.of(Map.of("itemId", component, "quantity", 1)));
        content.put("translations", List.of(text("vi-VN", "Kiếm", "Tăng công vật lý")));
        return content;
    }

    private void category() throws Exception {
        warehouse.category();
    }

    private Map<String, Object> create(String path, String code, Map<String, Object> content) throws Exception {
        return warehouse.create(path, code, content);
    }

    private UUID icon(MediaSemanticType type) {
        return warehouse.icon(type);
    }

    private static String draftPath(String path, Map<String, Object> entry) {
        return WarehouseFixture.draftPath(path, entry);
    }

    private static Map<String, Object> text(String locale, String name, String description) {
        return Map.of("locale", locale, "name", name, "description", description);
    }

    private Map<String, Object> send(MockHttpServletRequestBuilder request, Object body, int expected)
            throws Exception {
        return warehouse.send(request, body, expected);
    }

    private static long number(Map<String, Object> row, String key) {
        return ((Number) row.get(key)).longValue();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(Object value) {
        return (Map<String, Object>) value;
    }
}
