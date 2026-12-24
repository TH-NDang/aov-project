package com.wikiaov.community.tournament.internal.games.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.testsupport.DockerBacked;
import com.wikiaov.community.testsupport.PostgresTestConfiguration;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** V055 keeps what the lists of published games filter and order by, also for games published before it. */
@DockerBacked
class PublishedFactsMigrationIntegrationTest {
    private static final UUID PUBLISHED = UUID.randomUUID();
    private static final UUID DRAFTING = UUID.randomUUID();
    private static final UUID UNPUBLISHED = UUID.randomUUID();
    private static final String SNAPSHOT = """
            {"content": {"seriesId": "match", "number": 2, "sides": [
                {"participants": [{"playerId": "one", "hero": {"id": "florentino", "name": "Florentino"}},
                                  {"playerId": null, "hero": null}]},
                {"participants": [{"playerId": "two", "hero": {"id": null, "name": "Unknown"}}]}]},
             "series": {"tournamentId": "cup", "scheduledAt": "2026-12-06T10:00:00Z"}%s}""";
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();

    @BeforeAll
    static void migrateGamesPublishedBeforeV055() throws SQLException {
        DATABASE.start();
        flyway("54").migrate();
        game(PUBLISHED, SNAPSHOT.formatted(""));
        game(DRAFTING, SNAPSHOT.formatted(", \"drafting\": true"));
        game(UNPUBLISHED, null);

        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aGameKeepsItsMatchAndTournamentAndWhoSatInIt() throws SQLException {
        assertThat(fact(PUBLISHED, "tournamentId")).isEqualTo("cup");
        assertThat(fact(PUBLISHED, "seriesId")).isEqualTo("match");
        assertThat(fact(PUBLISHED, "scheduledAt")).isEqualTo("2026-12-06T10:00:00Z");
        assertThat(fact(PUBLISHED, "number")).isEqualTo("2");
        assertThat(has(PUBLISHED, "heroIds", "florentino")).isEqualTo("t");
        assertThat(has(PUBLISHED, "playerIds", "two")).isEqualTo("t");
        assertThat(has(PUBLISHED, "playerIds", "three")).isEqualTo("f");
    }

    @Test
    void onlyAGameWhoseDraftIsUnderWaySaysSo() throws SQLException {
        assertThat(fact(PUBLISHED, "drafting")).isEqualTo("false");
        assertThat(fact(DRAFTING, "drafting")).isEqualTo("true");
    }

    @Test
    void theFactsFollowTheSnapshot() throws SQLException {
        assertThat(read("SELECT published_facts::text FROM tournament.game WHERE id='" + UNPUBLISHED + "'")).isNull();

        execute("UPDATE tournament.game SET published_snapshot='" + SNAPSHOT.formatted("").replace("cup", "league")
                + "' WHERE id='" + UNPUBLISHED + "'");
        assertThat(fact(UNPUBLISHED, "tournamentId")).isEqualTo("league");

        execute("UPDATE tournament.game SET published_snapshot=NULL WHERE id='" + UNPUBLISHED + "'");
        assertThat(read("SELECT published_facts::text FROM tournament.game WHERE id='" + UNPUBLISHED + "'")).isNull();
    }

    private static void game(UUID id, @Nullable String snapshot) throws SQLException {
        execute("INSERT INTO tournament.game (id,version,content,published_snapshot,published_at,created_at,updated_at,"
                + "edited_by) VALUES ('" + id + "',0,'{}'," + (snapshot == null
                        ? "NULL,NULL"
                        : "'" + snapshot
                                + "',now()")
                + ",now(),now(),'import')");
    }

    private static @Nullable String fact(UUID id, String name) throws SQLException {
        return read("SELECT published_facts->>'" + name + "' FROM tournament.game WHERE id='" + id + "'");
    }

    private static @Nullable String has(UUID id, String list, String entry) throws SQLException {
        return read(
                "SELECT jsonb_exists(published_facts->'" + list + "','" + entry + "') FROM tournament.game WHERE id='"
                        + id + "'");
    }

    private static Flyway flyway(@Nullable String target) {
        var configuration = Flyway.configure()
                .dataSource(DATABASE.getJdbcUrl(), DATABASE.getUsername(), DATABASE.getPassword())
                .locations("classpath:db/migration");
        if (target != null) {
            configuration.target(target);
        }

        return configuration.load();
    }

    private static void execute(String sql) throws SQLException {
        try (var connection = DriverManager.getConnection(DATABASE.getJdbcUrl(), DATABASE.getUsername(),
                DATABASE.getPassword()); var statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private static @Nullable String read(String sql) throws SQLException {
        try (var connection = DriverManager.getConnection(DATABASE.getJdbcUrl(), DATABASE.getUsername(),
                DATABASE.getPassword());
                var statement = connection.createStatement();
                var result = statement.executeQuery(sql)) {
            assertThat(result.next()).isTrue();
            return result.getString(1);
        }
    }
}
