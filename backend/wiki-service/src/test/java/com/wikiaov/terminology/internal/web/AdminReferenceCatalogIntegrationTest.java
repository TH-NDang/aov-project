package com.wikiaov.terminology.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.arcana.internal.reference.persistence.ArcanaReferenceRepository;
import com.wikiaov.enchantment.internal.reference.persistence.EnchantmentReferenceRepository;
import com.wikiaov.hero.internal.reference.persistence.HeroReferenceRepository;
import com.wikiaov.item.internal.reference.persistence.ItemReferenceRepository;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.spell.internal.reference.persistence.SpellReferenceRepository;
import jakarta.persistence.EntityManagerFactory;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.annotation.DirtiesContext.ClassMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
@Import(TestcontainersConfiguration.class)
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
class AdminReferenceCatalogIntegrationTest {
    private final UUID ruleset = UUID.randomUUID();
    private final UUID otherRuleset = UUID.randomUUID();
    private final UUID firstPatch = UUID.randomUUID();
    private final UUID secondPatch = UUID.randomUUID();
    private final UUID hero = UUID.randomUUID();
    private final UUID head = UUID.randomUUID();
    private final Map<UUID, Long> ordinals = Map.of(firstPatch, 1L, secondPatch, 2L);

    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcTemplate sql;
    @Autowired
    JsonMapper json;
    @Autowired
    EntityManagerFactory entityManagerFactory;
    @Autowired
    HeroReferenceRepository heroes;
    @Autowired
    ItemReferenceRepository items;
    @Autowired
    ArcanaReferenceRepository arcana;
    @Autowired
    EnchantmentReferenceRepository enchantments;
    @Autowired
    SpellReferenceRepository spells;
    @MockitoBean
    JwtDecoder decoder;

    @BeforeEach
    void fixtures() {
        for (var id : List.of(ruleset, otherRuleset)) {
            sql.update("insert into patch.gameplay_ruleset values (?,?,?,'ACTIVE',now())", id,
                    "test-" + id, "Reference projection fixture");
        }
        for (var entry : ordinals.entrySet()) {
            UUID patch = UUID.randomUUID();
            sql.update("insert into patch.game_patch(id,code,status,created_at,created_by_issuer,created_by_subject)"
                    + " values (?,?,'PUBLISHED',now(),'test','editor')", patch, "patch-" + patch);
            sql.update("insert into patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,"
                    + "published_at,created_at) values (?,?,?,?,?,'PUBLISHED',now(),now())", entry.getKey(), patch,
                    ruleset, "standard", entry.getValue());
        }
        sql.update("insert into hero.hero values (?,?,now(),'test','editor')", hero, "hero-" + hero);
        heroRevision(ruleset, 1, "PUBLISHED", firstPatch, "Hero old");
        heroRevision(ruleset, 2, "PUBLISHED", secondPatch, "Hero current");
        heroRevision(ruleset, 3, "DISCARDED", secondPatch, "Hero discarded");
        heroRevision(ruleset, 4, "DRAFT", firstPatch, "Hero draft");
        heroRevision(otherRuleset, 8, "DRAFT", null, "Hero other ruleset");
    }

    @Test
    void authorizesWhitelistsAndReturnsOnlyCompactScopedFields() throws Exception {
        var item = warehouse("item", 0);
        mvc.perform(get("/api/wiki/v1/admin/reference-catalog")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/wiki/v1/admin/reference-catalog").with(jwt()))
                .andExpect(status().isForbidden());
        var reader = jwt().authorities(new SimpleGrantedAuthority("catalog:read"));
        mvc.perform(get("/api/wiki/v1/admin/reference-catalog?rulesetId=" + ruleset + "&unexpected=1").with(reader))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/wiki/v1/admin/reference-catalog?rulesetId=invalid").with(reader))
                .andExpect(status().isBadRequest());
        statistics().clear();
        var response = mvc.perform(get("/api/wiki/v1/admin/reference-catalog?rulesetId=" + ruleset).with(reader))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.rulesetId").value(ruleset.toString())).andReturn().getResponse()
                .getContentAsString();
        assertThat(statistics().getPrepareStatementCount()).isEqualTo(8);
        assertThat(statistics().getEntityLoadCount()).isZero();
        assertThat(response).contains("Hero draft", "Current item", hero.toString(), item.toString(), head.toString())
                .doesNotContain("Hero discarded", "Hero other ruleset", "OLD", "gameplay", "skills", "private-note");
        var tree = json.readTree(response);
        var heroEntry = tree.get("items").valueStream().filter(e -> e.get("kind").asString().equals("hero"))
                .findFirst().orElseThrow();
        assertThat(heroEntry.get("translations").size()).isEqualTo(2);
        assertThat(heroEntry.get("destinations").get("admin").asString()).startsWith("/hero/" + hero + "?revision=");
    }

    @Test
    void heroAliasesAreReadWithOneProjectionWithoutReplacingCanonicalTextOrAddingLocales() throws Exception {
        UUID entry = UUID.randomUUID();
        sql.update("insert into terminology.entry(id,reference_key,kind,display_order) values (?,?,'hero',0)",
                entry, hero.toString());
        sql.update("insert into terminology.translation(id,entry_id,locale,name,description,aliases)"
                + " values (?,?,'VI-vn','Outdated hero name','Outdated description',cast(? as jsonb))",
                UUID.randomUUID(), entry, "[\" Draft alias \",\"draft alias\"]");
        sql.update("insert into terminology.translation(id,entry_id,locale,name,description,aliases)"
                + " values (?,?,'th-TH','Private translation','Private description',cast(? as jsonb))",
                UUID.randomUUID(), entry, "[\"Hidden alias\"]");

        statistics().clear();
        var response = mvc.perform(get("/api/wiki/v1/admin/reference-catalog?rulesetId=" + ruleset)
                .with(jwt().authorities(new SimpleGrantedAuthority("catalog:read"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(statistics().getPrepareStatementCount()).isEqualTo(8);
        assertThat(statistics().getEntityLoadCount()).isZero();
        assertThat(response).contains("Hero draft", "Draft alias")
                .doesNotContain("Outdated hero name", "Outdated description", "Private translation", "Hidden alias");
        var candidate = json.readTree(response).get("items").valueStream()
                .filter(row -> row.get("id").asString().equals(hero.toString())).findFirst().orElseThrow();
        assertThat(candidate.get("translations").size()).isEqualTo(2);
        var vietnamese = candidate.get("translations").valueStream()
                .filter(row -> row.get("locale").asString().equals("vi-VN")).findFirst().orElseThrow();
        assertThat(vietnamese.get("name").asString()).isEqualTo("Hero draft");
        assertThat(vietnamese.get("aliases").size()).isEqualTo(1);
        assertThat(vietnamese.get("aliases").get(0).asString()).isEqualTo("Draft alias");
    }

    @Test
    void projectionQueryCountIsBoundedAsCatalogGrowsAndNeverHydratesEntities() {
        for (String domain : List.of("item", "arcana", "enchantment", "spell")) {
            warehouse(domain, 0);
        }
        var statistics = statistics();
        statistics.clear();
        assertThat(heroes.authoring(ruleset)).extracting(r -> r.name()).containsExactly("Hero draft EN", "Hero draft");
        assertThat(items.authoring(ruleset, ordinals)).hasSize(2);
        assertThat(arcana.authoring(ruleset, ordinals)).hasSize(2);
        assertThat(enchantments.authoring(ruleset, ordinals)).hasSize(2);
        assertThat(spells.authoring(ruleset, ordinals)).hasSize(2);
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(5);
        assertThat(statistics.getEntityLoadCount()).isZero();
        for (int index = 1; index <= 30; index++) {
            warehouse("item", index);
        }
        statistics.clear();
        var rows = items.authoring(ruleset, ordinals);
        assertThat(rows).hasSize(62);
        assertThat(rows).allSatisfy(r -> {
            assertThat(r.name()).startsWith("Current item");
            assertThat(r.description()).hasSizeLessThanOrEqualTo(4000);
        });
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(1);
        assertThat(statistics.getEntityLoadCount()).isZero();
    }

    @Test
    void publicProjectionsSelectPublishedHistoryAndHideRemovedAndUnscopedLegacySpells() {
        var owner = warehouse("item", 0);
        warehouse("spell", 0);
        warehouse("arcana", 0);
        warehouse("enchantment", 0);
        UUID legacy = UUID.randomUUID();
        UUID legacyRevision = UUID.randomUUID();
        sql.update("insert into spell.spell values (?,?,now(),'test','editor')", legacy, "legacy-" + legacy);
        sql.update("insert into spell.spell_revision(id,owner_id,ruleset_id,revision_no,state,version,"
                + "publication_sequence,published_at,cause,gameplay,created_at,updated_at,created_by_issuer,"
                + "created_by_subject,updated_by_issuer,updated_by_subject) values (?,?,?,1,'DRAFT',1,null,null,"
                + "'DATA_BASELINE',cast(? as jsonb),now(),now(),'test','editor','test','editor')", legacyRevision,
                legacy, ruleset, "{\"legacy\":true,\"availability\":\"REMOVED\"}");
        sql.update("insert into spell.spell_translation(id,revision_id,locale,target_key,name)"
                + " values (?,?,'vi-VN','','Unscoped legacy')", UUID.randomUUID(), legacyRevision);
        sql.update(
                "update spell.spell_revision set state='PUBLISHED',publication_sequence=1,published_at=now() where id=?",
                legacyRevision);
        var before = context(1);
        var statistics = statistics();
        statistics.clear();
        assertThat(heroes.published(before, ordinals, Instant.now())).extracting(r -> r.name())
                .containsExactly("Hero old EN", "Hero old");
        assertThat(items.published(before, ordinals)).extracting(r -> r.name()).containsExactly("OLD EN", "OLD");
        assertThat(spells.published(before, ordinals)).extracting(r -> r.name()).containsExactly("OLD EN", "OLD");
        assertThat(arcana.published(before, ordinals)).extracting(r -> r.name()).containsExactly("OLD EN", "OLD");
        assertThat(enchantments.published(before, ordinals)).extracting(r -> r.name()).containsExactly("OLD EN", "OLD");
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(9);
        assertThat(statistics.getEntityLoadCount()).isZero();
        var revision = sql.queryForObject("select id from item.item_revision where owner_id=? and revision_no=2",
                UUID.class, owner);
        sql.update("insert into item.item_patch_change_set values (?,?,?,?,null,?,cast(? as jsonb),"
                + "cast(? as jsonb),?,now(),'test','editor')", UUID.randomUUID(), owner, ruleset, secondPatch,
                revision, "[\"REMOVED\"]", "[{\"locale\":\"vi-VN\",\"text\":\"Removed\"}]",
                "https://source.test/removed");
        assertThat(items.published(context(2), ordinals)).isEmpty();
        assertThat(items.published(before, ordinals)).hasSize(2);
        sql.update("insert into item.item_patch_change_set values (?,?,?,null,null,?,cast(? as jsonb),"
                + "cast(? as jsonb),?,now(),'test','editor')", UUID.randomUUID(), owner, ruleset, revision,
                "[\"REMOVED\"]", "[{\"locale\":\"vi-VN\",\"text\":\"Removed long ago\"}]",
                "https://source.test/removed");
        assertThat(items.published(before, ordinals)).isEmpty();
        assertThat(heroes.published(context(2), ordinals, Instant.now())).extracting(r -> r.name())
                .containsExactly("Hero current EN", "Hero current");
    }

    @Test
    void emptyPatchOrderUsesSequenceTiesWithoutLoadingEntities() {
        for (String domain : List.of("item", "arcana", "enchantment", "spell")) {
            warehouse(domain, 0);
        }
        var statistics = statistics();
        statistics.clear();
        assertThat(items.authoring(ruleset, Map.of())).extracting(r -> r.name())
                .containsExactly("Earlier draft EN", "Earlier draft");
        assertThat(arcana.authoring(ruleset, Map.of())).extracting(r -> r.name())
                .containsExactly("Earlier draft EN", "Earlier draft");
        assertThat(enchantments.authoring(ruleset, Map.of())).extracting(r -> r.name())
                .containsExactly("Earlier draft EN", "Earlier draft");
        assertThat(spells.authoring(ruleset, Map.of())).extracting(r -> r.name())
                .containsExactly("Earlier draft EN", "Earlier draft");
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(4);
        assertThat(statistics.getEntityLoadCount()).isZero();
        statistics.clear();
        assertThat(items.published(context(1), Map.of())).extracting(r -> r.name())
                .containsExactly("Current item EN", "Current item");
        assertThat(heroes.published(context(1), Map.of(), Instant.now())).extracting(r -> r.name())
                .containsExactly("Hero current EN", "Hero current");
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(3);
        assertThat(statistics.getEntityLoadCount()).isZero();
    }

    @Test
    void publicHeroIgnoresPublishedSnapshotsAfterTheRequestedInstant() {
        var publishedAt = sql.query("select published_at from hero.hero_revision where hero_id=? and ruleset_id=? "
                + "and revision_no in (1,2) order by revision_no",
                (row, index) -> row.getTimestamp("published_at").toInstant(), hero, ruleset);
        assertThat(publishedAt).hasSize(2);
        var first = publishedAt.getFirst();
        var second = publishedAt.getLast();
        assertThat(second).isAfter(first);
        var asOf = first.plus(Duration.between(first, second).dividedBy(2)).truncatedTo(ChronoUnit.MICROS);

        var statistics = statistics();
        statistics.clear();
        assertThat(heroes.published(context(2), ordinals, asOf)).extracting(r -> r.name())
                .containsExactly("Hero old EN", "Hero old");
        assertThat(statistics.getPrepareStatementCount()).isEqualTo(1);
        assertThat(statistics.getEntityLoadCount()).isZero();
    }

    @Test
    void publicReferencesIncludeUnknownBaselinesWhileInvalidUnscopedDraftsCannotBePublished() {
        for (String domain : List.of("item", "spell")) {
            UUID owner = referenceOwner(domain);
            UUID baseline = referenceRevision(domain, owner, 1, "DATA_BASELINE", null, null,
                    "Baseline " + domain);
            var gamePatch = referenceDraft(domain, owner, 2, "GAME_PATCH", null, baseline,
                    "Unscoped game patch " + domain);
            assertPublicationRejected(domain, gamePatch);
            sql.update("update " + domain + "." + domain + "_revision set state='DISCARDED' where id=?", gamePatch);

            var correction = referenceDraft(domain, owner, 3, "CONTENT_CORRECTION", null, null,
                    "Independent correction " + domain);
            assertPublicationRejected(domain, correction);
            sql.update("update " + domain + "." + domain + "_revision set state='DISCARDED' where id=?", correction);

            var translation = referenceDraft(domain, owner, 4, "TRANSLATION_UPDATE", null, null,
                    "Independent translation " + domain);
            assertPublicationRejected(domain, translation);
        }

        var statistics = statistics();
        statistics.clear();
        assertThat(items.published(context(0), ordinals)).extracting(row -> row.name())
                .containsExactly("Baseline item");
        assertThat(spells.published(context(0), ordinals)).extracting(row -> row.name())
                .containsExactly("Baseline spell");
        assertThat(statistics.getEntityLoadCount()).isZero();
        assertThat(items.authoring(ruleset, ordinals)).extracting(row -> row.name())
                .containsExactly("Independent translation item");
        assertThat(spells.authoring(ruleset, ordinals)).extracting(row -> row.name())
                .containsExactly("Independent translation spell");
    }

    @Test
    void publicReferencesAllowInheritedUnscopedEditsButPreferAnEffectiveKnownPatch() {
        for (String domain : List.of("item", "spell")) {
            UUID owner = referenceOwner(domain);
            UUID baseline = referenceRevision(domain, owner, 1, "DATA_BASELINE", null, null,
                    "Baseline " + domain);
            UUID correction = referenceRevision(domain, owner, 2, "CONTENT_CORRECTION", null, baseline,
                    "Corrected " + domain);
            var correctedRows = domain.equals("item")
                    ? items.published(context(0), ordinals)
                    : spells.published(context(0), ordinals);
            assertThat(correctedRows).extracting(row -> row.name()).containsExactly("Corrected " + domain);

            referenceRevision(domain, owner, 3, "TRANSLATION_UPDATE", null, correction,
                    "Translated " + domain);
            var translatedRows = domain.equals("item")
                    ? items.published(context(0), ordinals)
                    : spells.published(context(0), ordinals);
            assertThat(translatedRows).extracting(row -> row.name()).containsExactly("Translated " + domain);

            referenceRevision(domain, owner, 4, "GAME_PATCH", firstPatch, baseline,
                    "Known patch " + domain);
            referenceRevision(domain, owner, 5, "CONTENT_CORRECTION", null, baseline,
                    "Latest baseline correction " + domain);
        }

        assertThat(items.published(context(0), ordinals)).extracting(row -> row.name())
                .containsExactly("Latest baseline correction item");
        assertThat(spells.published(context(0), ordinals)).extracting(row -> row.name())
                .containsExactly("Latest baseline correction spell");
        assertThat(items.published(context(1), ordinals)).extracting(row -> row.name())
                .containsExactly("Known patch item");
        assertThat(spells.published(context(1), ordinals)).extracting(row -> row.name())
                .containsExactly("Known patch spell");
    }

    @Test
    void historicalReferenceSelectionExcludesUnknownBaselinesAndKeepsKnownPatchSnapshots() {
        for (String domain : List.of("item", "spell")) {
            UUID owner = referenceOwner(domain);
            UUID baseline = referenceRevision(domain, owner, 1, "DATA_BASELINE", null, null,
                    "Baseline " + domain);
            assertThat(domain.equals("item")
                    ? items.published(context(0), ordinals, false)
                    : spells.published(context(0), ordinals, false)).isEmpty();
            referenceRevision(domain, owner, 2, "GAME_PATCH", firstPatch, baseline,
                    "Scoped " + domain);
            referenceRevision(domain, owner, 3, "CONTENT_CORRECTION", null, baseline,
                    "Later observation " + domain);
        }

        assertThat(items.published(context(1), ordinals, false)).extracting(row -> row.name())
                .containsExactly("Scoped item");
        assertThat(spells.published(context(1), ordinals, false)).extracting(row -> row.name())
                .containsExactly("Scoped spell");
        assertThat(heroes.published(context(1), ordinals, Instant.now(), false)).extracting(row -> row.name())
                .containsExactly("Hero old EN", "Hero old");
    }

    private UUID referenceOwner(String domain) {
        UUID owner = UUID.randomUUID();
        sql.update("insert into " + domain + "." + domain + " values (?,?,now(),'test','editor')", owner,
                "baseline-" + owner);
        return owner;
    }

    private UUID referenceRevision(String domain, UUID owner, int number, String cause, UUID patch, UUID source,
            String name) {
        UUID revision = referenceDraft(domain, owner, number, cause, patch, source, name);
        sql.update("update " + domain + "." + domain + "_revision set state='PUBLISHED',publication_sequence=?,"
                + "published_at=now() where id=?", number, revision);

        return revision;
    }

    private UUID referenceDraft(String domain, UUID owner, int number, String cause, UUID patch, UUID source,
            String name) {
        UUID revision = UUID.randomUUID();
        sql.update("insert into " + domain + "." + domain + "_revision(id,owner_id,ruleset_id,revision_no,state,"
                + "version,publication_sequence,published_at,cause,effective_from_patch_variant_id,source_revision_id,"
                + "gameplay,created_at,updated_at,created_by_issuer,created_by_subject,updated_by_issuer,"
                + "updated_by_subject) values (?,?,?,?,'DRAFT',1,null,null,?,?,?,cast(? as jsonb),now(),now(),"
                + "'test','editor','test','editor')", revision, owner, ruleset, number, cause, patch, source, "{}");
        String targetColumn = domain.equals("spell") ? "target_key," : "";
        String targetValue = domain.equals("spell") ? "''," : "";
        sql.update("insert into " + domain + "." + domain + "_translation(id,revision_id,locale," + targetColumn
                + "name,description) values (?,?,'vi-VN'," + targetValue + "?,?)", UUID.randomUUID(), revision,
                name, "Reference description");

        return revision;
    }

    private void assertPublicationRejected(String domain, UUID revision) {
        sql.execute((ConnectionCallback<Void>) connection -> {
            var savepoint = connection.setSavepoint();
            try (var update = connection.prepareStatement("update " + domain + "." + domain
                    + "_revision set state='PUBLISHED',publication_sequence=revision_no,published_at=now() where id=?")) {
                update.setObject(1, revision);
                assertThatThrownBy(update::executeUpdate).isInstanceOf(SQLException.class)
                        .satisfies(error -> assertThat(((SQLException) error).getSQLState()).isEqualTo("23514"));
            } finally {
                connection.rollback(savepoint);
                connection.releaseSavepoint(savepoint);
            }

            return null;
        });
    }

    private Statistics statistics() {
        return entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
    }

    private GameplayContext context(long ordinal) {
        return new GameplayContext(UUID.randomUUID(), "VN", ruleset, "test", UUID.randomUUID(), "test",
                ordinal == 1 ? firstPatch : secondPatch, ordinal, Instant.now());
    }

    private void heroRevision(UUID scope, int number, String state, UUID patch, String name) {
        var sections = new ArrayList<UUID>();
        for (String table : List.of("hero_profile_revision", "hero_overview_rating_revision",
                "hero_combat_stats_revision",
                "hero_skill_set_revision", "hero_skin_set_revision", "hero_media_binding_revision")) {
            UUID id = UUID.randomUUID();
            sections.add(id);
            sql.update("insert into hero." + table
                    + " (id,hero_id,state,created_at,created_by_issuer,created_by_subject) values (?,?,'DRAFT',now(),'test','editor')",
                    id, hero);
        }
        for (String locale : List.of("vi-VN", "en-US")) {
            sql.update(
                    "insert into hero.hero_profile_translation(profile_revision_id,locale,name,summary) values (?,?,?,?)",
                    sections.getFirst(), locale, name + (locale.equals("en-US") ? " EN" : ""), "Profile summary");
        }
        sql.update("insert into hero.hero_media_binding values (?,'HEAD',?)", sections.get(5), head);
        sql.update(
                "insert into hero.hero_revision(id,hero_id,ruleset_id,revision_no,state,version,publication_sequence,"
                        + "published_at,cause,effective_from_patch_variant_id,profile_revision_id,overview_rating_revision_id,"
                        + "combat_stats_revision_id,skills_revision_id,skins_revision_id,media_binding_revision_id,created_at,"
                        + "updated_at,created_by_issuer,created_by_subject,updated_by_issuer,updated_by_subject)"
                        + " values (?,?,?,?,?,1,?,?,'DATA_BASELINE',?,?,?,?,?,?,?,now(),now(),'test','editor','test','editor')",
                UUID.randomUUID(), hero, scope, number, state, state.equals("PUBLISHED") ? (long) number : null,
                state.equals("PUBLISHED") ? Timestamp.from(Instant.now().minusSeconds(60)) : null, patch,
                sections.get(0), sections.get(1), sections.get(2), sections.get(3), sections.get(4), sections.get(5));
    }

    private UUID warehouse(String domain, int index) {
        UUID owner = UUID.randomUUID();
        sql.update("insert into " + domain + "." + domain + " values (?,?,now(),'test','editor')", owner,
                "test-" + index + "-" + owner);
        for (int number = 1; number <= 4; number++) {
            UUID revision = UUID.randomUUID();
            String state = number <= 2 ? "PUBLISHED" : number == 3 ? "DRAFT" : "DISCARDED";
            UUID patch = number == 2 ? secondPatch : firstPatch;
            sql.update("insert into " + domain + "." + domain + "_revision values (?,?,?,?,?,1,?,?,"
                    + "'DATA_BASELINE',?,null,null,cast(? as jsonb),now(),now(),'test','editor','test','editor')",
                    revision, owner, ruleset, number, number <= 2 ? "DRAFT" : state, null,
                    null, patch,
                    "{\"translations\":[],\"notes\":\"private-note\"}");
            for (String locale : List.of("vi-VN", "en-US")) {
                String name = number == 2 ? "Current " + domain : number == 1 ? "OLD" : "Earlier draft";
                String target = domain.equals("spell") ? "target_key," : "";
                String targetValue = domain.equals("spell") ? "''," : "";
                sql.update("insert into " + domain + "." + domain + "_translation(id,revision_id,locale," + target
                        + "name,description) values (?,?,?," + targetValue + "?,?)", UUID.randomUUID(), revision,
                        locale, name + (locale.equals("en-US") ? " EN" : ""), "D".repeat(5000));
                if (domain.equals("spell")) {
                    sql.update("insert into spell.spell_translation(id,revision_id,locale,target_key,name,description)"
                            + " values (?,?,?,'state','State must not duplicate spell','State description')",
                            UUID.randomUUID(), revision, locale);
                }
            }
            if (number <= 2) {
                sql.update("update " + domain + "." + domain + "_revision set state='PUBLISHED',publication_sequence=?,"
                        + "published_at=? where id=?", number, Timestamp.from(Instant.now().minusSeconds(60)),
                        revision);
            }
        }
        return owner;
    }
}
