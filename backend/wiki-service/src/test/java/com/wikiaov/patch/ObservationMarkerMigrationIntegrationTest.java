package com.wikiaov.patch;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.wikiaov.DockerBacked;
import com.wikiaov.TestcontainersConfiguration;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * V115 hands everything observed at the marker s3-2026-observed to a real patch and deletes the marker: the catalog to
 * the patch each entry came into the game, the heroes to the patch before the marker.
 */
@DockerBacked
class ObservationMarkerMigrationIntegrationTest {
    private static final String[] PATCHES = {"2021-01-19", "2021-07-06", "2022-01-24", "2022-12-02", "2023-07-19",
            "2024-04-24", "2025-06-19", "2026-08-26", "s3-2026-observed", "2026-09-29"};

    @Test
    void movesEveryObservationOfTheMarkerToARealPatchAndDeletesTheMarker() throws Exception {
        try (var database = TestcontainersConfiguration.postgres()) {
            database.start();
            migrate(database, "112");
            UUID ruleset = UUID.randomUUID();
            Map<String, UUID> patches = new LinkedHashMap<>();
            UUID markerPatch = UUID.randomUUID();
            long epoch;
            Map<String, UUID> revisions = new LinkedHashMap<>();
            try (var c = connect(database)) {
                c.createStatement()
                        .execute("INSERT INTO patch.gameplay_ruleset(id,code,description,created_at) VALUES('"
                                + ruleset + "','aov-standard','Standard',now())");
                for (int i = 0; i < PATCHES.length; i++) {
                    UUID patch = PATCHES[i].equals("s3-2026-observed") ? markerPatch : UUID.randomUUID();
                    patches.put(PATCHES[i], variant(c, ruleset, patch, PATCHES[i], i + 1));
                }
                c.createStatement().execute("INSERT INTO patch.game_patch_translation(patch_id,locale,title,summary) "
                        + "VALUES('" + markerPatch + "','vi-VN','Mốc dữ liệu trước S4 2026','')");
                UUID marker = patches.get("s3-2026-observed");

                UUID old = owner(c, "item", "kiem-dai");
                revisions.put("old item undated", revision(c, "item", old, ruleset, 1, "DATA_BASELINE", null, null));
                revisions.put("old item observed", revision(c, "item", old, ruleset, 2, "DATA_BASELINE", marker, null));
                UUID astrolobe = owner(c, "item", "cau-chiem-tinh");
                UUID undated = revision(c, "item", astrolobe, ruleset, 1, "DATA_BASELINE", null, null);
                revisions.put("new item undated", undated);
                revisions.put("new item observed",
                        revision(c, "item", astrolobe, ruleset, 2, "CONTENT_CORRECTION", marker, undated));
                revisions.put("later item", revision(c, "item", owner(c, "item", "vo-anh-tien"), ruleset, 1,
                        "DATA_BASELINE", patches.get("2026-09-29"), null));
                revisions.put("emblem", revision(c, "enchantment", owner(c, "enchantment", "tuong-phan"), ruleset, 1,
                        "DATA_BASELINE", marker, null));
                revisions.put("named emblem", revision(c, "enchantment", owner(c, "enchantment", "luyen-kim"),
                        ruleset, 1, "DATA_BASELINE", marker, null));
                revisions.put("arcana", revision(c, "arcana", owner(c, "arcana", "do-3-tan-cong"), ruleset, 1,
                        "DATA_BASELINE", marker, null));
                UUID weaken = owner(c, "spell", "suy-nhuoc");
                revisions.put("named spell undated", revision(c, "spell", weaken, ruleset, 1, "DATA_BASELINE",
                        null, null));
                revisions.put("named spell observed", revision(c, "spell", weaken, ruleset, 2, "DATA_BASELINE",
                        marker, null));
                revisions.put("old spell undated", revision(c, "spell", owner(c, "spell", "cam-tru"), ruleset, 1,
                        "DATA_BASELINE", null, null));
                revisions.put("hero", hero(c, ruleset, marker));
                epoch = (Long) rows(c, "SELECT epoch FROM platform.catalog_cache_epoch").getFirst().getFirst();
            }

            migrate(database, null);

            try (var c = connect(database); var q = c.createStatement()) {
                Map<String, Object> patchOf = new LinkedHashMap<>();
                for (var entry : revisions.entrySet()) {
                    patchOf.put(entry.getKey(), rows(c, "SELECT v.variant_code FROM ("
                            + "SELECT id, effective_from_patch_variant_id e FROM item.item_revision UNION ALL "
                            + "SELECT id, effective_from_patch_variant_id FROM enchantment.enchantment_revision UNION ALL "
                            + "SELECT id, effective_from_patch_variant_id FROM arcana.arcana_revision UNION ALL "
                            + "SELECT id, effective_from_patch_variant_id FROM spell.spell_revision UNION ALL "
                            + "SELECT id, effective_from_patch_variant_id FROM hero.hero_revision) r "
                            + "LEFT JOIN patch.patch_variant v ON v.id = r.e WHERE r.id = '" + entry.getValue() + "'")
                            .getFirst().getFirst());
                }
                // An old entry applies from the first patch; one the notes bring in later, from that patch alone.
                assertThat(patchOf).containsEntry("old item undated", null)
                        .containsEntry("old item observed", "2021-01-19")
                        .containsEntry("new item undated", "2022-12-02")
                        .containsEntry("new item observed", "2022-12-02")
                        .containsEntry("later item", "2026-09-29")
                        .containsEntry("emblem", "2021-01-19")
                        .containsEntry("named emblem", "2021-07-06")
                        .containsEntry("arcana", "2021-01-19")
                        .containsEntry("named spell undated", "2022-01-24")
                        .containsEntry("named spell observed", "2022-01-24")
                        .containsEntry("old spell undated", null)
                        .containsEntry("hero", "2026-08-26");
                assertThat(rows(c, "SELECT count(*) FROM patch.patch_variant WHERE variant_code = 's3-2026-observed'"))
                        .containsExactly(List.of(0L));
                assertThat(rows(c, "SELECT count(*) FROM patch.game_patch WHERE id = '" + markerPatch + "'"))
                        .containsExactly(List.of(0L));
                // The marker's own step, the other markets' shop facts (V125), then the tower spell's dates (V138).
                assertThat(rows(c, "SELECT epoch FROM platform.catalog_cache_epoch"))
                        .containsExactly(List.of(epoch + 3));

                assertThatThrownBy(() -> q.execute("UPDATE item.item_revision SET effective_from_patch_variant_id = "
                        + "NULL WHERE id = '" + revisions.get("old item observed") + "'"))
                        .isInstanceOf(SQLException.class).hasMessageContaining("immutable");
                assertThatThrownBy(() -> q.execute("UPDATE hero.hero_revision SET version = 2 WHERE id = '"
                        + revisions.get("hero") + "'")).isInstanceOf(SQLException.class)
                        .hasMessageContaining("immutable");
            }
        }
    }

    private static void migrate(PostgreSQLContainer database, String target) {
        var configuration = Flyway.configure().dataSource(database.getJdbcUrl(), database.getUsername(),
                database.getPassword());
        if (target != null) {
            configuration.target(target);
        }
        configuration.load().migrate();
    }

    private static Connection connect(PostgreSQLContainer database) throws SQLException {
        return DriverManager.getConnection(database.getJdbcUrl(), database.getUsername(), database.getPassword());
    }

    private static UUID variant(Connection c, UUID ruleset, UUID patch, String code, int ordinal)
            throws SQLException {
        UUID variant = UUID.randomUUID();
        c.createStatement().execute("INSERT INTO patch.game_patch(id,code,status,created_at,created_by_issuer,"
                + "created_by_subject) VALUES('" + patch + "','" + code + "','PUBLISHED',now(),'test','editor')");
        c.createStatement().execute("INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,"
                + "ruleset_ordinal,status,published_at,created_at) VALUES('" + variant + "','" + patch + "','"
                + ruleset + "','" + code + "'," + ordinal + ",'PUBLISHED',now(),now())");
        return variant;
    }

    private static UUID owner(Connection c, String kind, String code) throws SQLException {
        UUID id = UUID.randomUUID();
        c.createStatement().execute("INSERT INTO " + kind + "." + kind + "(id,code,created_at,created_by_issuer,"
                + "created_by_subject) VALUES('" + id + "','" + code + "',now(),'test','editor')");
        return id;
    }

    /** A published catalog revision, numbered in the order it was published. */
    private static UUID revision(Connection c, String kind, UUID owner, UUID ruleset, int number, String cause,
            UUID patch, UUID source) throws SQLException {
        UUID id = UUID.randomUUID();
        c.createStatement().execute("INSERT INTO " + kind + "." + kind + "_revision(id,owner_id,ruleset_id,"
                + "revision_no,state,version,publication_sequence,published_at,cause,"
                + "effective_from_patch_variant_id,source_revision_id,gameplay,created_at,updated_at,"
                + "created_by_issuer,created_by_subject,updated_by_issuer,updated_by_subject) VALUES('" + id + "','"
                + owner + "','" + ruleset + "'," + number + ",'PUBLISHED',1," + number + ",now(),'" + cause + "',"
                + (patch == null ? "NULL" : "'" + patch + "'") + "," + (source == null ? "NULL" : "'" + source + "'")
                + ",'{}',now(),now(),'test','editor','test','editor')");
        return id;
    }

    /** A published hero revision whose sections are published too. */
    private static UUID hero(Connection c, UUID ruleset, UUID patch) throws SQLException {
        UUID hero = owner(c, "hero", "aleister");
        Map<String, UUID> sections = new LinkedHashMap<>();
        for (String table : List.of("hero_profile_revision", "hero_overview_rating_revision",
                "hero_combat_stats_revision", "hero_skill_set_revision", "hero_skin_set_revision",
                "hero_media_binding_revision")) {
            UUID id = UUID.randomUUID();
            sections.put(table, id);
            c.createStatement().execute("INSERT INTO hero." + table + "(id,hero_id,state,created_at,"
                    + "created_by_issuer,created_by_subject) VALUES('" + id + "','" + hero
                    + "','PUBLISHED',now(),'test','editor')");
        }
        UUID id = UUID.randomUUID();
        c.createStatement().execute("INSERT INTO hero.hero_revision(id,hero_id,ruleset_id,revision_no,state,version,"
                + "publication_sequence,published_at,cause,effective_from_patch_variant_id,profile_revision_id,"
                + "overview_rating_revision_id,combat_stats_revision_id,skills_revision_id,skins_revision_id,"
                + "media_binding_revision_id,created_at,updated_at,created_by_issuer,created_by_subject,"
                + "updated_by_issuer,updated_by_subject) VALUES('" + id + "','" + hero + "','" + ruleset
                + "',1,'PUBLISHED',1,1,now(),'DATA_BASELINE','" + patch + "','"
                + sections.get("hero_profile_revision") + "','" + sections.get("hero_overview_rating_revision")
                + "','" + sections.get("hero_combat_stats_revision") + "','" + sections.get("hero_skill_set_revision")
                + "','" + sections.get("hero_skin_set_revision") + "','" + sections.get("hero_media_binding_revision")
                + "',now(),now(),'test','editor','test','editor')");
        return id;
    }

    private static List<List<Object>> rows(Connection c, String sql) throws SQLException {
        List<List<Object>> result = new ArrayList<>();
        try (var rows = c.createStatement().executeQuery(sql)) {
            int columns = rows.getMetaData().getColumnCount();
            while (rows.next()) {
                List<Object> row = new ArrayList<>();
                for (int i = 1; i <= columns; i++) {
                    row.add(rows.getObject(i));
                }
                result.add(row);
            }
        }
        return result;
    }
}
