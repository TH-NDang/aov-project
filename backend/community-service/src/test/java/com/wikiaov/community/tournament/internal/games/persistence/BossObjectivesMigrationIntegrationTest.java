package com.wikiaov.community.tournament.internal.games.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.testsupport.DockerBacked;
import com.wikiaov.community.testsupport.PostgresTestConfiguration;
import java.sql.DriverManager;
import java.sql.SQLException;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** V075 tells the bosses of the late game from the Dark Slayers they were recorded as. */
@DockerBacked
class BossObjectivesMigrationIntegrationTest {
    private static final String LATE = "00000000-0000-0000-0000-000000000001";
    private static final String SHORT = "00000000-0000-0000-0000-000000000002";
    private static final String BARE = "00000000-0000-0000-0000-000000000003";
    /** One of the games whose counters were misread from 15:00 on. */
    private static final String MISREAD = "9e0aaa82-3a22-40d5-89c6-f26750b71a2d";
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();

    @BeforeAll
    static void migrateGamesRecordedBeforeV075() throws SQLException {
        DATABASE.start();
        flyway("74").migrate();

        game(LATE, "[" + objective("v1", 899, "DARK_SLAYER") + "," + objective("v2", 900, "TURRET") + ","
                + objective("v3", 1200, "DARK_SLAYER") + "]");
        game(SHORT, "[" + objective("v1", 600, "DARK_SLAYER") + "]");
        game(BARE, "null");
        game(MISREAD, "[" + objective("v1", 400, "DARK_SLAYER") + "," + objective("v2", 903, "ABYSSAL_DRAGON") + ","
                + objective("mine", 1000, "DARK_SLAYER") + "]");

        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aDarkSlayerFromFifteenMinutesOnBecomesABossInTheDraftAndInWhatReadersSee() throws SQLException {
        assertThat(objectives("content", LATE)).isEqualTo("v1 DARK_SLAYER, v2 TURRET, v3 BOSS");
        assertThat(objectives("published_snapshot -> 'content'", LATE)).isEqualTo("v1 DARK_SLAYER, v2 TURRET, v3 BOSS");
    }

    @Test
    void whatTheMachineMisreadGoesAndWhatAnEditorRecordedStays() throws SQLException {
        assertThat(objectives("content", MISREAD)).isEqualTo("v1 DARK_SLAYER, mine BOSS");
    }

    @Test
    void onlyTheGamesItCorrectsGetANewVersion() throws SQLException {
        assertThat(read("SELECT string_agg(version::text, ' ' ORDER BY id) FROM tournament.game WHERE id IN ('" + LATE
                + "','" + SHORT + "','" + BARE + "')")).isEqualTo("2 1 1");
        assertThat(read("SELECT bool_and(updated_at = published_at)::text FROM tournament.game")).isEqualTo("true");
    }

    private static String objective(String id, int second, String objective) {
        return "{\"id\":\"" + id + "\",\"kind\":\"OBJECTIVE\",\"side\":\"RED\",\"atSeconds\":" + second
                + ",\"objective\":\"" + objective + "\"}";
    }

    private static void game(String id, String events) throws SQLException {
        String content = "{\"number\":1,\"timeline\":{\"pauses\":[],\"fights\":[],\"events\":" + events + "}}";
        execute("INSERT INTO tournament.game (id,version,content,published_snapshot,published_at,created_at,updated_at,"
                + "edited_by) VALUES ('" + id + "',1,'" + content + "','{\"content\":" + content
                + "}',now(),now(),now(),'import')");
    }

    private static String objectives(String content, String id) throws SQLException {
        return read("SELECT string_agg(event ->> 'id' || ' ' || (event ->> 'objective'), ', ' ORDER BY place) "
                + "FROM tournament.game, jsonb_array_elements(" + content + " #> '{timeline,events}') "
                + "WITH ORDINALITY AS entry(event, place) WHERE id='" + id + "'");
    }

    private static Flyway flyway(String target) {
        var configuration = Flyway.configure()
                .dataSource(DATABASE.getJdbcUrl(), DATABASE.getUsername(), DATABASE.getPassword())
                .locations("classpath:db/migration");
        return target == null ? configuration.load() : configuration.target(target).load();
    }

    private static void execute(String sql) throws SQLException {
        try (var connection = DriverManager.getConnection(DATABASE.getJdbcUrl(), DATABASE.getUsername(),
                DATABASE.getPassword()); var statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private static String read(String sql) throws SQLException {
        try (var connection = DriverManager.getConnection(DATABASE.getJdbcUrl(), DATABASE.getUsername(),
                DATABASE.getPassword());
                var statement = connection.createStatement();
                var result = statement.executeQuery(sql)) {
            assertThat(result.next()).isTrue();
            return result.getString(1);
        }
    }
}
