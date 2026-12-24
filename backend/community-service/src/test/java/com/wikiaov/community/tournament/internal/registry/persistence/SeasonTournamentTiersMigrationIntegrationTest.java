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

/** V059 puts small seasons one tier below their circuit, in the draft and in the copy readers see. */
@DockerBacked
class SeasonTournamentTiersMigrationIntegrationTest {
    private static final String SMALL_INTERNATIONAL = "throne-of-glory-2017";
    private static final String SMALL_LEAGUE = "arena-of-glory-2017-spring";
    private static final String ITS_QUALIFIER = "arena-of-glory-2017-winter-promotion";
    private static final String SET_BY_HAND = "aov-star-league-season-1";
    private static final String FULL_SIZE = "arena-of-glory-2018-spring";
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();

    @BeforeAll
    static void migrateTournamentsWrittenBeforeV059() throws SQLException {
        DATABASE.start();
        flyway("58").migrate();

        published(tournament(SMALL_INTERNATIONAL, "S"), "S");
        published(tournament(SMALL_LEAGUE, "A"), "A");
        tournament(ITS_QUALIFIER, "C");
        published(tournament(SET_BY_HAND, "C"), "A");
        published(tournament(FULL_SIZE, "A"), "A");

        flyway("59").migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aSmallSeasonGoesDownOneTierAndKeepsTheRest() throws SQLException {
        assertThat(draft(SMALL_INTERNATIONAL)).isEqualTo("A:Cup:1");
        assertThat(copy(SMALL_INTERNATIONAL)).isEqualTo("A:Cup:kept");
        assertThat(draft(SMALL_LEAGUE)).isEqualTo("B:Cup:1");
        assertThat(copy(SMALL_LEAGUE)).isEqualTo("B:Cup:kept");
        assertThat(draft(ITS_QUALIFIER)).isEqualTo("D:Cup:1");
    }

    @Test
    void aTierSetByHandAndASeasonOfFullSizeStay() throws SQLException {
        assertThat(draft(SET_BY_HAND)).isEqualTo("C:Cup:0");
        assertThat(copy(SET_BY_HAND)).isEqualTo("A:Cup:kept");
        assertThat(draft(FULL_SIZE)).isEqualTo("A:Cup:0");
        assertThat(copy(FULL_SIZE)).isEqualTo("A:Cup:kept");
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
