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

/** V067 gives games published before their players' roster lines named them otherwise the names of those lines. */
@DockerBacked
class PublishedRosterNamesMigrationIntegrationTest {
    private static final UUID CUP = UUID.randomUUID();
    private static final UUID LEAGUE = UUID.randomUUID();
    private static final UUID KOG = UUID.randomUUID();
    private static final UUID BRU = UUID.randomUUID();
    private static final UUID RENAMED = UUID.randomUUID();
    private static final UUID LEFT = UUID.randomUUID();
    private static final UUID PLAIN = UUID.randomUUID();
    private static final UUID BEFORE = UUID.randomUUID();
    private static final UUID NAMED = UUID.randomUUID();
    private static final UUID ELSEWHERE = UUID.randomUUID();
    private static final UUID OTHER_TEAM = UUID.randomUUID();
    private static final UUID UNPUBLISHED = UUID.randomUUID();
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();

    @BeforeAll
    static void migrateGamesPublishedBeforeV067() throws SQLException {
        DATABASE.start();
        flyway("66").migrate();
        for (var tournament : new UUID[] {CUP, LEAGUE}) {
            record("tournament", tournament);
        }
        for (var team : new UUID[] {KOG, BRU}) {
            record("team", team);
        }
        for (var player : new UUID[] {RENAMED, LEFT, PLAIN}) {
            record("player", player);
        }
        line(KOG, RENAMED, "\"JDust\"", false);
        line(KOG, LEFT, "\"Trashed\"", true);
        line(KOG, PLAIN, "null", false);
        game(BEFORE, CUP, KOG, "");
        game(NAMED, CUP, KOG, ",\"shownNames\":{\"" + RENAMED + "\":\"JDust\"}");
        game(ELSEWHERE, LEAGUE, KOG, "");
        game(OTHER_TEAM, CUP, BRU, "");
        execute("INSERT INTO tournament.game (id,version,content,created_at,updated_at,edited_by) VALUES ('"
                + UNPUBLISHED + "',0,'{}',now(),now(),'import')");

        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aGameTakesTheNameItsTournamentsRosterGivesAPlayer() throws SQLException {
        assertThat(shownNames(BEFORE)).isEqualTo("{\"" + RENAMED + "\": \"JDust\"}");
    }

    @Test
    void aGameThatTakesNamesHasNothingNewToPublish() throws SQLException {
        assertThat(read("SELECT updated_at=published_at FROM tournament.game WHERE id='" + BEFORE + "'"))
                .isEqualTo("t");
    }

    @Test
    void aGameThatShowsTheNamesAlreadyIsLeftAlone() throws SQLException {
        assertThat(shownNames(NAMED)).isEqualTo("{\"" + RENAMED + "\": \"JDust\"}");
        assertThat(version(NAMED)).isEqualTo("0");
    }

    @Test
    void aLineOfAnotherTournamentOrTeamNamesNoOne() throws SQLException {
        assertThat(shownNames(ELSEWHERE)).isNull();
        assertThat(shownNames(OTHER_TEAM)).isNull();
    }

    @Test
    void aGameNeverPublishedStaysWithoutACopy() throws SQLException {
        assertThat(read("SELECT published_snapshot::text FROM tournament.game WHERE id='" + UNPUBLISHED + "'"))
                .isNull();
    }

    private static @Nullable String shownNames(UUID game) throws SQLException {
        return read("SELECT published_snapshot->>'shownNames' FROM tournament.game WHERE id='" + game + "'");
    }

    private static @Nullable String version(UUID game) throws SQLException {
        return read("SELECT version FROM tournament.game WHERE id='" + game + "'");
    }

    private static void record(String kind, UUID id) throws SQLException {
        execute("INSERT INTO tournament." + kind + " (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + id + "',0,'" + kind + "-" + id + "','Name','{}',now(),now(),'import')");
    }

    private static void line(UUID team, UUID player, String shownName, boolean trashed) throws SQLException {
        execute("INSERT INTO tournament.roster_membership (id,version,tournament_id,team_id,player_id,content,"
                + "created_at,updated_at,deleted_at,edited_by) VALUES ('" + UUID.randomUUID() + "',0,'" + CUP + "','"
                + team + "','" + player + "','{\"tournamentId\":\"" + CUP + "\",\"teamId\":\"" + team
                + "\",\"playerId\":\"" + player + "\",\"shownName\":" + shownName + "}',now(),now(),"
                + (trashed ? "now()" : "NULL") + ",'import')");
    }

    /** A published game in which every player sat for {@code team}. */
    private static void game(UUID id, UUID tournament, UUID team, String more) throws SQLException {
        execute("INSERT INTO tournament.game (id,version,content,published_snapshot,published_at,created_at,updated_at,"
                + "edited_by) VALUES ('" + id + "',0,'{}','{\"content\":{\"sides\":[{\"teamId\":\"" + team
                + "\",\"participants\":[{\"playerId\":\"" + RENAMED + "\"},{\"playerId\":\"" + LEFT
                + "\"},{\"playerId\":\"" + PLAIN + "\"},{\"playerId\":null}]}]},\"series\":{\"tournamentId\":\""
                + tournament + "\"}" + more + "}',now(),now(),now(),'import')");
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
