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

/** V057 gives tournaments the tier of the site's own rule, in the draft and in the copy readers see. */
@DockerBacked
class SiteTournamentTiersMigrationIntegrationTest {
    private static final String INTERNATIONAL = "arena-of-valor-international-championship-2026";
    private static final String PRACTICE = "arena-of-valor-world-cup-2018-bootcamp";
    private static final String NEVER_PUBLISHED = "aov-star-league-2024-winter";
    private static final String SET_BY_HAND = "arena-of-valor-premier-league-2026";
    private static final String ALREADY_RIGHT = "aog-2026-winter";
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();

    @BeforeAll
    static void migrateTournamentsWrittenBeforeV057() throws SQLException {
        DATABASE.start();
        flyway("56").migrate();

        published(tournament(INTERNATIONAL, "A"), "A");
        published(tournament(PRACTICE, "S"), "S");
        tournament(NEVER_PUBLISHED, "B");
        published(tournament(SET_BY_HAND, "B"), "A");
        published(tournament(ALREADY_RIGHT, "A"), "A");

        flyway("57").migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void theDraftAndThePublishedCopyTakeTheNewTierAndKeepTheRest() throws SQLException {
        assertThat(draft(INTERNATIONAL)).isEqualTo("S:Cup:1");
        assertThat(copy(INTERNATIONAL)).isEqualTo("S:Cup:kept");
        assertThat(draft(PRACTICE)).isEqualTo("D:Cup:1");
        assertThat(copy(PRACTICE)).isEqualTo("D:Cup:kept");
        assertThat(draft(NEVER_PUBLISHED)).isEqualTo("A:Cup:1");
    }

    @Test
    void aTierSetByHandAndOneThatWasRightStay() throws SQLException {
        assertThat(draft(SET_BY_HAND)).isEqualTo("B:Cup:0");
        assertThat(copy(SET_BY_HAND)).isEqualTo("A:Cup:kept");
        assertThat(draft(ALREADY_RIGHT)).isEqualTo("A:Cup:0");
        assertThat(copy(ALREADY_RIGHT)).isEqualTo("A:Cup:kept");
    }

    private static String draft(String code) throws SQLException {
        return value("SELECT concat_ws(':', content->>'tier', content->>'name', version) FROM tournament.tournament "
                + "WHERE code='" + code + "'");
    }

    private static String copy(String code) throws SQLException {
        return value("SELECT concat_ws(':', plan.published_snapshot#>>'{tournament,tier}', "
                + "plan.published_snapshot#>>'{tournament,name}', plan.published_snapshot->>'teams') "
                + "FROM tournament.competition_plan plan JOIN tournament.tournament event ON event.id = plan.id "
                + "WHERE event.code='" + code + "'");
    }

    private static UUID tournament(String code, String tier) throws SQLException {
        var id = UUID.randomUUID();
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + id + "',0,'" + code + "','Cup','{\"code\":\"" + code + "\",\"name\":\"Cup\","
                + "\"tier\":\"" + tier + "\"}',now(),now(),'import')");
        return id;
    }

    private static void published(UUID id, String tier) throws SQLException {
        execute("INSERT INTO tournament.competition_plan (id,version,content,published_snapshot,published_at,"
                + "updated_at,edited_by) VALUES ('" + id + "',0,'{}','{\"tournament\":{\"name\":\"Cup\",\"tier\":\""
                + tier + "\"},\"teams\":\"kept\"}',now(),now(),'import')");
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
