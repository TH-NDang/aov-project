package com.wikiaov.community.tournament.internal.registry.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.testsupport.DockerBacked;
import com.wikiaov.community.testsupport.PostgresTestConfiguration;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** V061 gives the contests of single players the kind of their own, in the draft and in the copy readers see. */
@DockerBacked
class SoloEventsMigrationIntegrationTest {
    private static final String SOLO = "Arena of Valor Premier League 2026 - 1v1 Tournament";
    private static final String TEAMS = "Arena of Valor Premier League 2026 - Wildcard";
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();

    @BeforeAll
    static void migrateTournamentsWrittenBeforeV061() throws SQLException {
        DATABASE.start();
        flyway("60").migrate();

        published(tournament("solo", SOLO, "CUP"), "CUP");
        tournament("solo-draft", SOLO, "OTHER");
        published(tournament("wildcard", TEAMS, "QUALIFIER"), "QUALIFIER");

        flyway("61").migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aContestOfSinglePlayersTakesItsKindAndHasNoTier() throws SQLException {
        assertThat(draft("solo")).isEqualTo("SOLO:UNKNOWN:f:1");
        assertThat(copy("solo")).isEqualTo("SOLO:UNKNOWN:f:kept");
        assertThat(draft("solo-draft")).isEqualTo("SOLO:UNKNOWN:f:1");
    }

    @Test
    void aPartForTeamsStays() throws SQLException {
        assertThat(draft("wildcard")).isEqualTo("QUALIFIER:C:t:0");
        assertThat(copy("wildcard")).isEqualTo("QUALIFIER:C:t:kept");
    }

    private static String draft(String code) throws SQLException {
        return value("SELECT concat_ws(':', content->>'competitionType', content->>'tier', "
                + "jsonb_exists(content, 'tierPin'), version) FROM tournament.tournament WHERE code='" + code + "'");
    }

    private static String copy(String code) throws SQLException {
        return value("SELECT concat_ws(':', plan.published_snapshot#>>'{tournament,competitionType}', "
                + "plan.published_snapshot#>>'{tournament,tier}', "
                + "jsonb_exists(plan.published_snapshot->'tournament', 'tierPin'), "
                + "plan.published_snapshot->>'teams') FROM tournament.competition_plan plan "
                + "JOIN tournament.tournament event ON event.id = plan.id WHERE event.code='" + code + "'");
    }

    private static UUID tournament(String code, String name, String type) throws SQLException {
        var id = UUID.randomUUID();
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + id + "',0,'" + code + "','" + name + "','{\"code\":\"" + code + "\",\"name\":\"" + name
                + "\"," + kind(type) + "}',now(),now(),'import')");
        return id;
    }

    private static void published(UUID id, String type) throws SQLException {
        execute("INSERT INTO tournament.competition_plan (id,version,content,published_snapshot,published_at,"
                + "updated_at,edited_by) VALUES ('" + id + "',0,'{}','{\"tournament\":{" + kind(type)
                + "},\"teams\":\"kept\"}',now(),now(),'import')");
    }

    private static String kind(String type) {
        return "\"competitionType\":\"" + type + "\",\"tier\":\"C\",\"tierPin\":{\"tier\":\"C\",\"reason\":\"r\"}";
    }

    private static Flyway flyway(String target) {
        return Flyway.configure()
                .dataSource(DATABASE.getJdbcUrl(), DATABASE.getUsername(), DATABASE.getPassword())
                .locations("classpath:db/migration")
                .target(target)
                .load();
    }

    private static void execute(String sql) throws SQLException {
        try (var connection = DriverManager.getConnection(DATABASE.getJdbcUrl(), DATABASE.getUsername(),
                DATABASE.getPassword()); var statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private static String value(String sql) throws SQLException {
        try (var connection = DriverManager.getConnection(DATABASE.getJdbcUrl(), DATABASE.getUsername(),
                DATABASE.getPassword());
                var statement = connection.createStatement();
                var rows = statement.executeQuery(sql)) {
            assertThat(rows.next()).isTrue();
            return rows.getString(1);
        }
    }
}
