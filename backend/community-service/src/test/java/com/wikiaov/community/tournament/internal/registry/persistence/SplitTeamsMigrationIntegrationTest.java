package com.wikiaov.community.tournament.internal.registry.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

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

/**
 * V058 joins the teams an import split in two: matches, rosters, places and published copies go to the page that stays,
 * whose aliases take in the other names, and the emptied page goes to the trash.
 */
@DockerBacked
class SplitTeamsMigrationIntegrationTest {
    private static final UUID TALON = UUID.fromString("7593affd-1ab4-41d9-8432-9d5da5457e78");
    private static final UUID TALON_BRACKET = UUID.fromString("94216321-ddf1-430c-9d6f-57dffed7db0e");
    private static final UUID TALON_ROSTER = UUID.fromString("5abeb3ee-f96a-4288-87e1-21be5b55135e");
    private static final UUID PHANTOM = UUID.randomUUID();
    private static final UUID RIVAL = UUID.randomUUID();
    private static final UUID CUP = UUID.randomUUID();
    private static final UUID GROUP_MATCH = UUID.randomUUID();
    private static final UUID FINAL_MATCH = UUID.randomUUID();
    private static final UUID OTHER_MATCH = UUID.randomUUID();
    private static final UUID ON_BOTH = UUID.randomUUID();
    private static final UUID ON_ONE = UUID.randomUUID();
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();

    @BeforeAll
    static void migrateTeamsSplitBeforeV058() throws SQLException {
        DATABASE.start();
        flyway("57").migrate();

        team(TALON, "talon-esports", "Talon Esports", "TLN", "\"talon\",\"tln\"");
        team(TALON_BRACKET, "talon-esports-th", "Talon Esports", "TLN", "\"dtln\",\"th dtac talon esports\"");
        team(TALON_ROSTER, "th-talon-esports", "th talon esports", null, "");
        team(PHANTOM, "saigon-phantom", "Saigon Phantom", "SGP", "");
        team(RIVAL, "rival", "Rival", "RVL", "");
        record("tournament", CUP, cup());
        record("series", GROUP_MATCH, match(TALON, PHANTOM));
        record("series", FINAL_MATCH, match(PHANTOM, TALON_BRACKET));
        record("series", OTHER_MATCH, match(PHANTOM, RIVAL));
        game(FINAL_MATCH, PHANTOM, TALON_BRACKET);
        game(OTHER_MATCH, PHANTOM, RIVAL);
        player(ON_BOTH);
        player(ON_ONE);
        line(TALON, ON_BOTH);
        line(TALON_ROSTER, ON_BOTH);
        line(TALON_ROSTER, ON_ONE);
        plan();
        execute("INSERT INTO community.entity_follow (id,kind,entity_id,actor,created_at) VALUES "
                + "(gen_random_uuid(),'TEAM','" + TALON_BRACKET + "','reader',now())");

        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void theMatchesPlacesStaffAndRosterStandOnOnePage() throws SQLException {
        assertThat(value("SELECT count(*) FROM tournament.series WHERE '" + TALON + "' IN (team_a_id,team_b_id)"))
                .isEqualTo("2");
        assertThat(value("SELECT content->'placements'->0->>'teamId' FROM tournament.tournament")).isEqualTo(id(TALON));
        assertThat(value("SELECT content->'staff'->0->>'teamId' FROM tournament.tournament")).isEqualTo(id(TALON));
        assertThat(value("SELECT count(*) FROM tournament.roster_membership WHERE team_id='" + TALON
                + "' AND content->>'teamId'='" + TALON + "' AND deleted_at IS NULL")).isEqualTo("2");
        assertThat(value("SELECT count(*) FROM tournament.roster_membership WHERE player_id='" + ON_BOTH
                + "' AND deleted_at IS NULL")).isEqualTo("1");
        assertThat(value("SELECT count(*) FROM community.entity_follow WHERE entity_id='" + TALON + "'"))
                .isEqualTo("1");
    }

    @Test
    void thePublishedCopiesNameTheKeptTeamOnceAndAsItIsNow() throws SQLException {
        for (var copies : new String[] {
                "SELECT published_snapshot FROM tournament.game",
                "SELECT snapshot FROM tournament.game_publication",
                "SELECT published_snapshot FROM tournament.competition_plan",
                "SELECT content FROM tournament.plan_revision"}) {
            var from = "SELECT count(*) FROM (" + copies + ") copy(document) WHERE ";
            assertThat(value(from + "CAST(document AS text) ~ '" + TALON_BRACKET + "|" + TALON_ROSTER + "'"))
                    .as(copies).isEqualTo("0");
            assertThat(value(from + "document->'teams'->'" + TALON + "'->>'code'='talon-esports'"))
                    .as(copies).isEqualTo("1");
        }
        assertThat(value("SELECT CAST(content->'entrants' AS text) FROM tournament.competition_plan"))
                .isEqualTo("[{\"teamId\": \"" + TALON + "\"}, {\"teamId\": \"" + PHANTOM + "\"}]");
        assertThat(value("SELECT jsonb_array_length(published_snapshot->'plan'->'entrants') "
                + "FROM tournament.competition_plan")).isEqualTo("2");
    }

    @Test
    void aGameTheTeamDidNotPlayKeepsItsOwnTeams() throws SQLException {
        var copy = " FROM tournament.game WHERE series_id='" + OTHER_MATCH + "'";
        assertThat(value("SELECT published_snapshot->'tournament'->'staff'->0->>'teamId'" + copy))
                .isEqualTo(id(TALON));
        assertThat(value("SELECT published_snapshot->'tournament'->'placements'->0->>'teamId'" + copy))
                .isEqualTo(id(TALON));
        assertThat(value("SELECT count(*) FROM (SELECT jsonb_object_keys(published_snapshot->'teams')" + copy
                + ") team")).isEqualTo("2");
    }

    @Test
    void theOtherNamesBecomeAliasesAndTheEmptiedPagesGoToTheTrash() throws SQLException {
        assertThat(value("SELECT CAST(content->'aliases' AS text) FROM tournament.team WHERE id='" + TALON + "'"))
                .isEqualTo("[\"talon\", \"tln\", \"dtln\", \"th dtac talon esports\", \"th talon esports\"]");
        assertThat(value("SELECT count(*) FROM tournament.team WHERE deleted_at IS NOT NULL AND id IN ('"
                + TALON_BRACKET + "','" + TALON_ROSTER + "')")).isEqualTo("2");
        assertThat(value("SELECT count(*) FROM tournament.team WHERE deleted_at IS NULL")).isEqualTo("3");
    }

    @Test
    void teamsThatMetInAMatchStayTwoTeams() {
        assertThatThrownBy(() -> value("SELECT tournament.merge_team('" + PHANTOM + "','" + TALON + "')"))
                .hasMessageContaining("they are two teams");
    }

    private static String id(UUID id) {
        return id.toString();
    }

    private static String cup() {
        return "{\"code\":\"cup\",\"name\":\"Cup\",\"placements\":[{\"place\":\"1\",\"teamId\":\"" + TALON_BRACKET
                + "\"}],\"staff\":[{\"role\":\"COACH\",\"teamId\":\"" + TALON_ROSTER + "\"}]}";
    }

    private static String match(UUID a, UUID b) {
        return "{\"code\":\"m-" + UUID.randomUUID() + "\",\"tournamentId\":\"" + CUP + "\",\"teamAId\":\"" + a
                + "\",\"teamBId\":\"" + b + "\"}";
    }

    private static void team(UUID id, String code, String name, String shortName, String aliases) throws SQLException {
        execute("INSERT INTO tournament.team (id,version,code,name,content,created_at,updated_at,edited_by) VALUES ('"
                + id + "',0,'" + code + "','" + name + "','" + teamContent(code, name, shortName, aliases)
                + "',now(),now(),'import')");
    }

    private static String teamContent(String code, String name, String shortName, String aliases) {
        return "{\"code\":\"" + code + "\",\"name\":\"" + name + "\",\"shortName\":"
                + (shortName == null ? "null" : "\"" + shortName + "\"") + ",\"aliases\":[" + aliases + "]}";
    }

    private static void record(String table, UUID id, String content) throws SQLException {
        execute("INSERT INTO tournament." + table + " (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + id + "',0,'" + id + "','x','" + content + "',now(),now(),'import')");
    }

    private static void game(UUID match, UUID blue, UUID red) throws SQLException {
        var game = UUID.randomUUID();
        String content = "{\"seriesId\":\"" + match + "\",\"number\":1,\"sides\":[{\"side\":\"BLUE\",\"teamId\":\""
                + blue + "\"},{\"side\":\"RED\",\"teamId\":\"" + red + "\"}]}";
        String snapshot = "{\"content\":" + content + ",\"series\":" + match(blue, red) + ",\"tournament\":" + cup()
                + ",\"teams\":{\"" + blue + "\":" + teamContent("blue", "Blue", "BLU", "") + ",\"" + red + "\":"
                + teamContent("red", "Red", "RED", "") + "}}";
        execute("INSERT INTO tournament.game (id,version,series_id,game_number,content,published_snapshot,published_at,"
                + "created_at,updated_at,edited_by) VALUES ('" + game + "',0,'" + match + "',1,'" + content + "','"
                + snapshot + "',now(),now(),now(),'import')");
        execute("INSERT INTO tournament.game_publication (id,game_id,published_at,actor,action,snapshot) VALUES "
                + "(gen_random_uuid(),'" + game + "',now(),'import','PUBLISH','" + snapshot + "')");
    }

    private static void player(UUID id) throws SQLException {
        execute("INSERT INTO tournament.player (id,version,code,name,content,created_at,updated_at,edited_by) VALUES ('"
                + id + "',0,'" + id + "','x','{\"nickname\":\"x\"}',now(),now(),'import')");
    }

    private static void line(UUID team, UUID player) throws SQLException {
        execute("INSERT INTO tournament.roster_membership (id,version,tournament_id,team_id,player_id,content,"
                + "created_at,updated_at,edited_by) VALUES (gen_random_uuid(),0,'" + CUP + "','" + team + "','" + player
                + "','{\"tournamentId\":\"" + CUP + "\",\"teamId\":\"" + team + "\",\"playerId\":\"" + player
                + "\"}',now(),now(),'import')");
    }

    private static void plan() throws SQLException {
        String entrants = "[{\"teamId\":\"" + TALON_ROSTER + "\"},{\"teamId\":\"" + PHANTOM + "\"},{\"teamId\":\""
                + TALON
                + "\"},{\"teamId\":\"" + TALON_BRACKET + "\"}]";
        String snapshot = "{\"plan\":{\"entrants\":" + entrants + "},\"teams\":{\"" + TALON + "\":"
                + teamContent("talon-esports", "Talon Esports", "TLN", "") + ",\"" + TALON_BRACKET + "\":"
                + teamContent("talon-esports-th", "Talon Esports", "TLN", "") + "}}";
        execute("INSERT INTO tournament.competition_plan (id,version,content,published_snapshot,published_at,updated_at,"
                + "edited_by) VALUES ('" + CUP + "',0,'{\"entrants\":" + entrants + "}','" + snapshot
                + "',now(),now(),'import')");
        execute("INSERT INTO tournament.plan_revision (id,tournament_id,content,action,actor,created_at) VALUES "
                + "(gen_random_uuid(),'" + CUP + "','" + snapshot + "','PUBLISH','import',now())");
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
