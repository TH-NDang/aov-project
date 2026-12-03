package com.wikiaov.hero.internal.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.DockerBacked;
import com.wikiaov.TestcontainersConfiguration;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * ADR-016 as amended on 2026-12-03: V105 moves every link a hero change kept of its own onto its patch's links, then
 * drops the column.
 */
@DockerBacked
class HeroChangeSourceLinkMigrationIntegrationTest {
    private static final String RULESET = "00000000-0000-0000-0000-0000000000a1";
    private static final String FIRST = "00000000-0000-0000-0000-0000000000c1";
    private static final String SECOND = "00000000-0000-0000-0000-0000000000c2";
    private static final String SHARED = "https://lienquan.garena.vn/a/";

    @Test
    void ownLinksJoinThePatchOnceAndLeaveTheChangesAndTheirSummaries() throws Exception {
        try (var database = TestcontainersConfiguration.postgres()) {
            database.start();
            migrate(database, "104");
            try (var c = connect(database); var statement = c.createStatement()) {
                statement.execute("INSERT INTO patch.gameplay_ruleset VALUES ('" + RULESET
                        + "','aov-test','Test','ACTIVE',now())");
                variant(c, FIRST, "first", 1);
                variant(c, SECOND, "second", 2);
                for (int n = 1; n <= 5; n++) {
                    statement.execute("INSERT INTO hero.hero VALUES ('" + hero(n) + "','h" + n + "',now(),'t','e')");
                }
                statement.execute("INSERT INTO patch.variant_source VALUES (gen_random_uuid(),'" + FIRST + "',0,'"
                        + SHARED + "','Việt Nam','vi-VN','VN')");
                change(c, "1e1", FIRST, 1, "2026-11-01T01:00:00Z", SHARED);
                change(c, "1e2", FIRST, 2, "2026-11-01T02:00:00Z", " https://www.rov.in.th/expserver/b ");
                change(c, "1e3", FIRST, 3, "2026-11-01T03:00:00Z", "  ");
                change(c, "1e4", FIRST, 4, "2026-11-01T00:30:00Z", null);
                change(c, "1e5", FIRST, 5, "2026-11-01T05:00:00Z", null);
                change(c, "2e1", SECOND, 1, "2026-11-02T01:00:00Z", "https://moba.garena.tw/news/d");
                change(c, "2e2", SECOND, 2, "2026-11-02T02:00:00Z", "https://moba.garena.tw/news/d");
                change(c, "2e3", SECOND, 3, "2026-11-02T00:00:00Z", "https://aov.garena.co.id/patch-12en");
                summary(c, "1e1", "vi-VN", "Tăng sức mạnh");
                summary(c, "1e4", "vi-VN", "Giảm hồi chiêu\nNguồn: https://lienquan.garena.vn/c/ \nĐối chiếu bài.");
                summary(c, "1e4", "en", "Nguồn: https://lienquan.garena.vn/c/\nShorter cooldown");
                summary(c, "1e5", "vi-VN", "Nguồn: " + SHARED);
                summary(c, "2e1", "vi-VN", "Nguồn: không rõ\nGhi chú");
            }

            migrate(database, null);

            try (var c = connect(database)) {
                assertThat(rows(c, "SELECT position || ' ' || url || ' ' || label || ' ' || coalesce(locale, '-') "
                        + "FROM patch.variant_source WHERE variant_id = '" + FIRST + "' ORDER BY position"))
                        .containsExactly("0 " + SHARED + " Việt Nam vi-VN",
                                "1 https://lienquan.garena.vn/c/ Việt Nam vi-VN",
                                "2 https://www.rov.in.th/expserver/b Thái Lan · Thử nghiệm th-TH");
                assertThat(rows(c, "SELECT position || ' ' || url || ' ' || label || ' ' || coalesce(locale, '-') "
                        + "FROM patch.variant_source WHERE variant_id = '" + SECOND + "' ORDER BY position"))
                        .containsExactly("0 https://aov.garena.co.id/patch-12en Indonesia en",
                                "1 https://moba.garena.tw/news/d Đài Loan zh-TW");
                assertThat(rows(c, "SELECT h.code || ' ' || t.locale || ' ' || replace(t.summary, E'\\n', ' | ') "
                        + "FROM hero.hero_patch_change_translation t "
                        + "JOIN hero.hero_patch_change_set s ON s.id = t.change_set_id "
                        + "JOIN hero.hero h ON h.id = s.hero_id ORDER BY h.code, t.locale, t.summary"))
                        .containsExactly("h1 vi-VN Nguồn: không rõ | Ghi chú", "h1 vi-VN Tăng sức mạnh",
                                "h4 en Shorter cooldown", "h4 vi-VN Giảm hồi chiêu | Đối chiếu bài.",
                                "h5 vi-VN Nguồn: " + SHARED);
                assertThat(rows(c, "SELECT count(*)::text FROM information_schema.columns WHERE table_schema = "
                        + "'hero' AND table_name = 'hero_patch_change_set' AND column_name = 'source_url'"))
                        .containsExactly("0");
            }
        }
    }

    private static String hero(int n) {
        return "00000000-0000-0000-0000-0000000000d" + n;
    }

    private static void migrate(PostgreSQLContainer database, String target) {
        var configuration = Flyway.configure().dataSource(database.getJdbcUrl(), database.getUsername(),
                database.getPassword());
        (target == null ? configuration : configuration.target(target)).load().migrate();
    }

    private static Connection connect(PostgreSQLContainer database) throws SQLException {
        return DriverManager.getConnection(database.getJdbcUrl(), database.getUsername(), database.getPassword());
    }

    private static void variant(Connection c, String variant, String code, int ordinal) throws SQLException {
        String patch = variant.replace("-0000000000c", "-0000000000b");
        try (var statement = c.createStatement()) {
            statement.execute("INSERT INTO patch.game_patch(id,code,status,created_at,created_by_issuer,"
                    + "created_by_subject) VALUES('" + patch + "','" + code + "','PUBLISHED',now(),'t','e')");
            statement.execute("INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,"
                    + "status,published_at,created_at) VALUES('" + variant + "','" + patch + "','" + RULESET + "','"
                    + code + "'," + ordinal + ",'PUBLISHED',now(),now())");
        }
    }

    private static void change(Connection c, String id, String variant, int hero, String at, String url)
            throws SQLException {
        try (var insert = c.prepareStatement("""
                INSERT INTO hero.hero_patch_change_set (id, patch_variant_id, hero_id, created_at, created_by_issuer,
                    created_by_subject, source_kind, source_url)
                VALUES (?::uuid, ?::uuid, ?::uuid, ?::timestamptz, 't', 'e', 'PATCH_NOTES', ?)
                """)) {
            insert.setString(1, "00000000-0000-0000-0000-000000000" + id);
            insert.setString(2, variant);
            insert.setString(3, hero(hero));
            insert.setString(4, at);
            insert.setString(5, url);
            insert.executeUpdate();
        }
    }

    private static void summary(Connection c, String id, String locale, String text) throws SQLException {
        try (var insert = c.prepareStatement(
                "INSERT INTO hero.hero_patch_change_translation VALUES (?::uuid, ?, ?)")) {
            insert.setString(1, "00000000-0000-0000-0000-000000000" + id);
            insert.setString(2, locale);
            insert.setString(3, text);
            insert.executeUpdate();
        }
    }

    private static List<String> rows(Connection c, String sql) throws SQLException {
        var values = new ArrayList<String>();
        try (var statement = c.createStatement(); var result = statement.executeQuery(sql)) {
            while (result.next()) {
                values.add(result.getString(1));
            }
        }
        return values;
    }
}
