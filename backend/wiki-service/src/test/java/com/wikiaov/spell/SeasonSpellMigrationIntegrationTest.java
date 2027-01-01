package com.wikiaov.spell;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.DockerBacked;
import com.wikiaov.TestcontainersConfiguration;
import java.util.List;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** V135, V136 and V138 record when the spells the game no longer has came into it and when they left it. */
@DockerBacked
class SeasonSpellMigrationIntegrationTest {
    private static final UUID RULESET = UUID.randomUUID();
    private static final String SHIELD = "la-chan-sinh-menh";
    private static final String TREASURE = "tu-bao-bon";
    private static final String AIRCRAFT = "vien-binh-lien-hiep";
    private static final String TOWER = "cam-tru";

    private final PostgreSQLContainer database = TestcontainersConfiguration.postgres();
    private JdbcClient jdbc;

    @BeforeEach
    void migrateToTheVersionBefore() {
        database.start();
        jdbc = JdbcClient.create(new DriverManagerDataSource(database.getJdbcUrl(), database.getUsername(),
                database.getPassword()));
        migrate("134");
        jdbc.sql("INSERT INTO patch.gameplay_ruleset(id,code,description,created_at) VALUES(?,'aov-standard',"
                + "'Standard',now())").param(RULESET).update();
        spell(SHIELD, "PUBLISHED");
        spell(TREASURE, "DRAFT");
    }

    @AfterEach
    void stop() {
        database.stop();
    }

    @Test
    void givesBothSpellsASnapshotFromThePatchThatBroughtThemIn() {
        patches("2026-01-07", "2026-03-27", "2026-06-26");

        migrate(null);

        assertThat(jdbc.sql("""
                SELECT s.code, r.revision_no, r.cause, v.variant_code, r.gameplay->>'legacy' legacy,
                       r.gameplay->>'availability' availability,
                       (SELECT count(*) FROM spell.spell_translation t WHERE t.revision_id = r.id) languages
                FROM spell.spell_revision r JOIN spell.spell s ON s.id = r.owner_id
                JOIN patch.patch_variant v ON v.id = r.effective_from_patch_variant_id
                WHERE r.state = 'PUBLISHED' ORDER BY s.code""").query((row, number) -> List.of(row.getString(1),
                row.getLong(2), row.getString(3), row.getString(4), row.getString(5), row.getString(6),
                row.getLong(7))).list()).containsExactly(
                        List.of(SHIELD, 2L, "DATA_BASELINE", "2026-01-07", "false", "AVAILABLE", 5L),
                        List.of(TREASURE, 2L, "DATA_BASELINE", "2026-01-07", "false", "AVAILABLE", 5L));
    }

    @Test
    void recordsTheAdditionAndTheRemovalInEveryLanguage() {
        patches("2026-01-07", "2026-03-27", "2026-06-26");

        migrate(null);

        assertThat(jdbc.sql("""
                SELECT s.code, v.variant_code, c.kinds->>0, jsonb_array_length(c.translations)
                FROM spell.spell_patch_change_set c JOIN spell.spell s ON s.id = c.owner_id
                JOIN patch.patch_variant v ON v.id = c.patch_variant_id
                ORDER BY s.code, v.ruleset_ordinal""").query((row, number) -> List.of(row.getString(1),
                row.getString(2), row.getString(3), row.getInt(4))).list()).containsExactly(
                        List.of(SHIELD, "2026-01-07", "ADDED", 5), List.of(SHIELD, "2026-06-26", "REMOVED", 5),
                        List.of(TREASURE, "2026-01-07", "ADDED", 5), List.of(TREASURE, "2026-06-26", "REMOVED", 5));
    }

    @Test
    void keepsTheOldSnapshotAndDiscardsTheDraft() {
        patches("2026-01-07", "2026-06-26");

        migrate(null);

        assertThat(jdbc.sql("""
                SELECT s.code, r.state FROM spell.spell_revision r JOIN spell.spell s ON s.id = r.owner_id
                WHERE r.revision_no = 1 ORDER BY s.code""")
                .query((row, number) -> List.of(row.getString(1), row.getString(2))).list())
                .containsExactly(List.of(SHIELD, "PUBLISHED"), List.of(TREASURE, "DISCARDED"));
    }

    @Test
    void changesNothingWithoutThePatchThatRemovedThem() {
        patches("2026-01-07");

        migrate(null);

        assertThat(jdbc.sql("SELECT count(*) FROM spell.spell_revision").query(Long.class).single()).isEqualTo(2);
        assertThat(jdbc.sql("SELECT count(*) FROM spell.spell_patch_change_set").query(Long.class).single()).isZero();
    }

    @Test
    void givesTheAircraftASnapshotForEachPatchThatSetItsFigures() {
        spell(AIRCRAFT, "PUBLISHED");
        patches("2025-06-19", "2025-07-31", "2025-12-18", "2026-01-07");

        migrate(null);

        assertThat(jdbc.sql("""
                SELECT r.revision_no, r.cause, v.variant_code, r.gameplay->>'cooldownSeconds' cooldown,
                       substring(t.description from 'stats: ([0-9]+) HP') health,
                       substring(t.description from 'shield of ([^%]+%)') shield
                FROM spell.spell_revision r JOIN spell.spell s ON s.id = r.owner_id
                JOIN patch.patch_variant v ON v.id = r.effective_from_patch_variant_id
                JOIN spell.spell_translation t ON t.revision_id = r.id AND t.locale = 'en-US'
                WHERE r.state = 'PUBLISHED' AND s.code = ? ORDER BY r.revision_no""").param(AIRCRAFT)
                .query((row, number) -> List.of(row.getLong(1), row.getString(2), row.getString(3), row.getString(4),
                        row.getString(5), row.getString(6)))
                .list()).containsExactly(List.of(2L, "DATA_BASELINE", "2025-06-19", "90", "3200", "100 + 3%"),
                        List.of(3L, "GAME_PATCH", "2025-07-31", "60", "3600", "120 + 4%"),
                        List.of(4L, "GAME_PATCH", "2025-12-18", "60", "3250", "120 + 4%"));
    }

    @Test
    void recordsWhatEachPatchDidToTheAircraftInEveryLanguage() {
        spell(AIRCRAFT, "PUBLISHED");
        patches("2025-06-19", "2025-07-31", "2025-12-18", "2026-01-07");

        migrate(null);

        assertThat(jdbc.sql("""
                SELECT v.variant_code, c.kinds->>0, jsonb_array_length(c.translations)
                FROM spell.spell_patch_change_set c JOIN spell.spell s ON s.id = c.owner_id
                JOIN patch.patch_variant v ON v.id = c.patch_variant_id
                WHERE s.code = ? ORDER BY v.ruleset_ordinal""").param(AIRCRAFT)
                .query((row, number) -> List.of(row.getString(1), row.getString(2), row.getInt(3))).list())
                .containsExactly(List.of("2025-06-19", "ADDED", 5), List.of("2025-07-31", "BUFF", 5),
                        List.of("2025-12-18", "NERF", 5), List.of("2026-01-07", "REMOVED", 5));
    }

    @Test
    void leavesTheAircraftInTheArchiveWithoutOneOfItsPatches() {
        spell(AIRCRAFT, "PUBLISHED");
        patches("2025-06-19", "2025-07-31", "2026-01-07");

        migrate(null);

        assertThat(jdbc.sql("SELECT count(*) FROM spell.spell_revision r JOIN spell.spell s ON s.id = r.owner_id "
                + "WHERE s.code = ?").param(AIRCRAFT).query(Long.class).single()).isEqualTo(1);
    }

    @Test
    void givesTheTowerSpellItsTextFromTheFirstPatchOnAndTheChangeThatRemovedIt() {
        spell(TOWER, "DRAFT");
        jdbc.sql("INSERT INTO spell.spell_translation(id,revision_id,locale,target_key,name,description) "
                + "SELECT gen_random_uuid(), r.id, 'en-US', '', 'Disrupt', 'Disables a structure.' "
                + "FROM spell.spell_revision r JOIN spell.spell s ON s.id = r.owner_id WHERE s.code = ?").param(TOWER)
                .update();
        jdbc.sql("UPDATE spell.spell_revision SET state = 'PUBLISHED', published_at = now(), publication_sequence = 1 "
                + "WHERE owner_id = (SELECT id FROM spell.spell WHERE code = ?)").param(TOWER).update();
        patches("2021-01-19", "2022-01-24");

        migrate(null);

        assertThat(jdbc.sql("""
                SELECT r.revision_no, v.variant_code, r.gameplay->>'legacy', r.gameplay->>'availability', t.name,
                       removed.variant_code, c.kinds->>0, jsonb_array_length(c.translations)
                FROM spell.spell_revision r JOIN spell.spell s ON s.id = r.owner_id
                JOIN patch.patch_variant v ON v.id = r.effective_from_patch_variant_id
                JOIN spell.spell_translation t ON t.revision_id = r.id
                JOIN spell.spell_patch_change_set c ON c.to_revision_id = r.id
                JOIN patch.patch_variant removed ON removed.id = c.patch_variant_id
                WHERE r.state = 'PUBLISHED' AND s.code = ?""").param(TOWER)
                .query((row, number) -> List.of(row.getLong(1), row.getString(2), row.getString(3), row.getString(4),
                        row.getString(5), row.getString(6), row.getString(7), row.getInt(8)))
                .list()).containsExactly(
                        List.of(2L, "2021-01-19", "false", "AVAILABLE", "Disrupt", "2022-01-24", "REMOVED", 5));
    }

    @Test
    void leavesTheTowerSpellInTheArchiveWithoutThePatchThatRemovedIt() {
        spell(TOWER, "PUBLISHED");
        patches("2021-01-19");

        migrate(null);

        assertThat(jdbc.sql("SELECT count(*) FROM spell.spell_revision r JOIN spell.spell s ON s.id = r.owner_id "
                + "WHERE s.code = ?").param(TOWER).query(Long.class).single()).isEqualTo(1);
    }

    private void migrate(String target) {
        var configuration = Flyway.configure().dataSource(database.getJdbcUrl(), database.getUsername(),
                database.getPassword());
        if (target != null) {
            configuration.target(target);
        }
        configuration.load().migrate();
    }

    private void patches(String... codes) {
        for (int i = 0; i < codes.length; i++) {
            UUID patch = UUID.randomUUID();
            jdbc.sql("INSERT INTO patch.game_patch(id,code,status,created_at,created_by_issuer,created_by_subject) "
                    + "VALUES(?,?,'PUBLISHED',now(),'test','editor')").params(patch, codes[i]).update();
            jdbc.sql("INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,"
                    + "published_at,created_at) VALUES(?,?,?,?,?,'PUBLISHED',now(),now())")
                    .params(UUID.randomUUID(), patch, RULESET, codes[i], i + 1).update();
        }
    }

    /** A spell as the wiki held it: one snapshot without a patch that says the game no longer has it. */
    private void spell(String code, String state) {
        UUID owner = UUID.randomUUID();
        jdbc.sql("INSERT INTO spell.spell(id,code,created_at,created_by_issuer,created_by_subject) "
                + "VALUES(?,?,now(),'test','editor')").params(owner, code).update();
        jdbc.sql("""
                INSERT INTO spell.spell_revision(id,owner_id,ruleset_id,revision_no,state,version,publication_sequence,
                    published_at,cause,gameplay,created_at,updated_at,created_by_issuer,created_by_subject,
                    updated_by_issuer,updated_by_subject)
                SELECT ?,?,?,1,state,1,CASE state WHEN 'PUBLISHED' THEN 1 END,CASE state WHEN 'PUBLISHED' THEN now() END,
                    'DATA_BASELINE','{"legacy": true, "availability": "REMOVED"}',now(),now(),'test','editor','test',
                    'editor'
                FROM (VALUES (?)) given (state)""").params(UUID.randomUUID(), owner, RULESET, state).update();
    }
}
