package com.wikiaov.community.tournament.internal.registry.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.testsupport.DockerBacked;
import com.wikiaov.community.testsupport.PostgresTestConfiguration;
import com.wikiaov.community.tournament.internal.domain.TournamentContent;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.json.JsonMapper;

/**
 * V062 joins the other teams an import split, moves the tournaments that stand with another team to their own team, and
 * has the careers of players and staff name the team that is left. V063 repairs the empty lists of the teams it founds.
 * V066 keeps the edit time of the games a merge rewrites.
 * V070 joins the duplicate pages that were left.
 */
@DockerBacked
class MisplacedTeamsMigrationIntegrationTest {
    private static final UUID SMG = UUID.randomUUID();
    private static final UUID SMG_BRACKET = UUID.randomUUID();
    private static final UUID AKT = UUID.randomUUID();
    private static final UUID AKT_BRACKET = UUID.randomUUID();
    private static final UUID Z9 = UUID.randomUUID();
    private static final UUID WOLVES = UUID.fromString("547effe2-ce6d-4c17-a26b-51ed8b949c4a");
    private static final UUID FIGHTING_FISH = UUID.randomUUID();
    private static final UUID MVP = UUID.randomUUID();
    private static final UUID MVP_BRACKET = UUID.randomUUID();
    private static final UUID EVOS = UUID.randomUUID();
    private static final UUID EVOS_TH = UUID.randomUUID();
    private static final UUID WORLD_CUP = UUID.randomUUID();
    private static final UUID ROAD_TO_APL = UUID.randomUUID();
    private static final UUID SERIES_B = UUID.randomUUID();
    private static final UUID PUBLISHED = UUID.randomUUID();
    private static final UUID EDITED = UUID.randomUUID();
    private static final UUID JAPANESE = UUID.randomUUID();
    private static final UUID VIETNAMESE = UUID.randomUUID();
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();

    @BeforeAll
    static void migrateTeamsAsTheyStoodBeforeV062() throws SQLException {
        DATABASE.start();
        flyway("61").migrate();

        team(SMG, "still-moving-under-gunfire", "Still Moving Under Gunfire", "\"SMG\"", "TW");
        team(SMG_BRACKET, "smg", "smg", "null", "TW");
        team(AKT, "akt", "AKT", "null", "ID");
        team(AKT_BRACKET, "team-akt", "Team AKT", "\"AKT\"", "SG");
        team(Z9, "z9-gaming", "Z9 Gaming", "\"Z9\"", "VN");
        team(FIGHTING_FISH, "workpoint-fighting-fish", "workpoint fighting fish", "null", "TH");
        team(MVP, "mvp", "MVP", "null", "KR");
        team(MVP_BRACKET, "mvp-ea3db5ef", "mvp <!--", "null", "KR");
        team(EVOS, "evos-esports", "EVOS Esports", "null", "ID");
        team(EVOS_TH, "evos-esports-th", "EVOS Esports TH", "null", "TH");
        event(WORLD_CUP, "arena-of-valor-world-cup-2021");
        event(ROAD_TO_APL, "arena-of-valor-premier-league-2020-thailand");
        event(SERIES_B, "arena-of-glory-series-b-2022-spring");
        var played = match(WORLD_CUP, Z9, SMG_BRACKET);
        game(PUBLISHED, played, 1, "null", "null");
        game(EDITED, played, 2, "\"new\"", "\"old\"");
        match(SERIES_B, Z9, AKT);
        match(WORLD_CUP, MVP_BRACKET, EVOS);
        place(ROAD_TO_APL, EVOS);
        place(WORLD_CUP, EVOS);
        plan(SERIES_B, Z9);
        player(JAPANESE);
        player(VIETNAMESE);
        line(WORLD_CUP, JAPANESE);
        line(SERIES_B, VIETNAMESE);
        career("japanese", JAPANESE, step(WORLD_CUP, "World Cup", "Z9 Gaming", Z9));
        career("vietnamese", VIETNAMESE, step(SERIES_B, "Series B", "Z9 Gaming", Z9) + ","
                + step(WORLD_CUP, "World Cup", "smg", SMG_BRACKET) + ","
                + step(WORLD_CUP, "World Cup · smg", "Coach", SMG_BRACKET) + ","
                + step(WORLD_CUP, "World Cup", "workpoint fighting fish", FIGHTING_FISH));

        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aTournamentThatStoodWithAnotherTeamGoesToItsOwn() throws SQLException {
        assertThat(value("SELECT count(*) FROM tournament.series WHERE '" + WOLVES + "' IN (team_a_id,team_b_id)"
                + " AND tournament_id='" + SERIES_B + "'")).isEqualTo("1");
        assertThat(value("SELECT team_id FROM tournament.roster_membership WHERE player_id='" + VIETNAMESE + "'"))
                .isEqualTo(WOLVES.toString());
        assertThat(value("SELECT content->>'country' FROM tournament.team WHERE id='" + WOLVES + "'")).isEqualTo("VN");
        assertThat(value("SELECT count(*) FROM community.page WHERE kind='TEAM' AND entity_id='" + WOLVES + "'"))
                .isEqualTo("1");
    }

    @Test
    void theServiceCanReadATeamTheMigrationFounded() throws SQLException {
        var founded = JSON.readValue(value("SELECT content FROM tournament.team WHERE id='" + WOLVES + "'"),
                TournamentContent.Team.class);
        assertThat(founded.name()).isEqualTo("Wolves Esports");
        assertThat(founded.aliases()).isEmpty();
        assertThat(founded.formerLogos()).isEmpty();
    }

    @Test
    void theCopiesOfAPlanHoldTheFoundedTeamWithLists() throws SQLException {
        var copied = JSON.readValue(value("SELECT published_snapshot#>'{teams," + WOLVES + "}'"
                + " FROM tournament.competition_plan WHERE id='" + SERIES_B + "'"), TournamentContent.Team.class);
        assertThat(copied.aliases()).isEmpty();
        assertThat(copied.formerLogos()).isEmpty();
    }

    @Test
    void theOtherTournamentsStayWithTheTeamThatPlayedThem() throws SQLException {
        assertThat(value("SELECT count(*) FROM tournament.series WHERE '" + Z9 + "' IN (team_a_id,team_b_id)"
                + " AND tournament_id='" + WORLD_CUP + "'")).isEqualTo("1");
        assertThat(value("SELECT team_id FROM tournament.roster_membership WHERE player_id='" + JAPANESE + "'"))
                .isEqualTo(Z9.toString());
        assertThat(value("SELECT content->>'country' FROM tournament.team WHERE id='" + Z9 + "'")).isEqualTo("JP");
    }

    @Test
    void careersNameTheTeamThatIsLeftInDraftsAndPublishedPages() throws SQLException {
        for (var copy : new String[] {"content", "published_content"}) {
            assertThat(value("SELECT string_agg(concat_ws('/',step->>'title',step->>'role',team.code),'; ' ORDER BY n)"
                    + " FROM community.page page, jsonb_array_elements(page." + copy + "->'history')"
                    + " WITH ORDINALITY AS history(step,n) JOIN community.page team"
                    + " ON CAST(team.id AS text)=step->>'relatedPageId' WHERE page.kind='PLAYER'"
                    + " AND page.code='vietnamese'")).as(copy)
                    .isEqualTo("Series B/Wolves Esports/wolves-esports; "
                            + "World Cup/Still Moving Under Gunfire/still-moving-under-gunfire; "
                            + "World Cup · Still Moving Under Gunfire/Coach/still-moving-under-gunfire; "
                            + "World Cup/Workpoint Fighting Fish/workpoint-fighting-fish");
        }
        assertThat(value("SELECT content->'history'->0->>'role' FROM community.page WHERE code='japanese'"))
                .isEqualTo("Z9 Gaming");
    }

    @Test
    void theTeamThatStaysTakesOnlyWhatItLacks() throws SQLException {
        assertThat(value("SELECT concat_ws('/',content->>'shortName',content->>'country') FROM tournament.team"
                + " WHERE id='" + AKT + "'")).isEqualTo("AKT/ID");
        assertThat(value("SELECT CAST(content->'aliases' AS text) FROM tournament.team WHERE id='" + SMG + "'"))
                .isEqualTo("[\"smg\"]");
        assertThat(value("SELECT count(*) FROM tournament.team WHERE deleted_at IS NOT NULL")).isEqualTo("3");
    }

    @Test
    void aTeamWhoseMatchesStoodOnAnotherPageGetsThemWithoutTheMarkupInItsNames() throws SQLException {
        assertThat(value("SELECT count(*) FROM tournament.series WHERE '" + MVP + "' IN (team_a_id,team_b_id)"))
                .isEqualTo("1");
        assertThat(value("SELECT CAST(content->'aliases' AS text) FROM tournament.team WHERE id='" + MVP + "'"))
                .isEqualTo("[]");
    }

    @Test
    void onlyTheThaiQualifierNamesTheThaiTeamOfEvos() throws SQLException {
        assertThat(value("SELECT content->'placements'->0->>'teamId' FROM tournament.tournament WHERE id='"
                + ROAD_TO_APL + "'")).isEqualTo(EVOS_TH.toString());
        assertThat(value("SELECT content->'placements'->0->>'teamId' FROM tournament.tournament WHERE id='"
                + WORLD_CUP + "'")).isEqualTo(EVOS.toString());
    }

    @Test
    void aGameTheMergeRewroteIsNotAnEditedOneUnlessItsDraftHoldsMore() throws SQLException {
        assertThat(value("SELECT CAST(content AS text) FROM tournament.game WHERE id='" + PUBLISHED + "'"))
                .contains(SMG.toString());
        assertThat(value("SELECT updated_at=published_at FROM tournament.game WHERE id='" + PUBLISHED + "'"))
                .isEqualTo("t");
        assertThat(value("SELECT updated_at>published_at FROM tournament.game WHERE id='" + EDITED + "'"))
                .isEqualTo("t");
    }

    @Test
    void aLaterMergeLeavesTheEditTimeOfTheGames() throws SQLException {
        execute("SELECT tournament.hand_over_events(ARRAY['" + WORLD_CUP + "'::uuid],'" + SMG + "','" + AKT + "')");
        assertThat(value("SELECT CAST(content AS text) FROM tournament.game WHERE id='" + PUBLISHED + "'"))
                .contains(AKT.toString());
        assertThat(value("SELECT updated_at=published_at FROM tournament.game WHERE id='" + PUBLISHED + "'"))
                .isEqualTo("t");
        execute("SELECT tournament.hand_over_events(ARRAY['" + WORLD_CUP + "'::uuid],'" + AKT + "','" + SMG + "')");
    }

    private static void team(UUID id, String code, String name, String shortName, String country) throws SQLException {
        execute("INSERT INTO tournament.team (id,version,code,name,content,created_at,updated_at,edited_by) VALUES ('"
                + id + "',0,'" + code + "','" + name + "','{\"code\":\"" + code + "\",\"name\":\"" + name
                + "\",\"shortName\":" + shortName + ",\"country\":\"" + country + "\",\"aliases\":[]}',now(),now(),"
                + "'import')");
        page("TEAM", code, id, "{\"name\":\"" + name + "\"}");
    }

    private static void event(UUID id, String code) throws SQLException {
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + id + "',0,'" + code + "','x','{\"code\":\"" + code + "\"}',now(),now(),'import')");
    }

    private static UUID match(UUID event, UUID a, UUID b) throws SQLException {
        var id = UUID.randomUUID();
        execute("INSERT INTO tournament.series (id,version,code,name,content,created_at,updated_at,edited_by) VALUES ('"
                + id + "',0,'" + id + "','x','{\"tournamentId\":\"" + event + "\",\"teamAId\":\"" + a
                + "\",\"teamBId\":\"" + b + "\"}',now(),now(),'import')");
        return id;
    }

    /** A game published yesterday with the bracket's name of SMG; publishing filled in its season. */
    private static void game(UUID id, UUID match, int number, String note, String publishedNote) throws SQLException {
        var content = "{\"seriesId\":\"" + match + "\",\"sides\":[{\"teamId\":\"" + SMG_BRACKET + "\"}],\"note\":";
        execute("INSERT INTO tournament.game (id,version,series_id,game_number,content,published_snapshot,published_at,"
                + "created_at,updated_at,edited_by) VALUES ('" + id + "',0,'" + match + "'," + number + ",'" + content
                + note + ",\"seasonId\":null}','{\"content\":" + content + publishedNote
                + ",\"seasonId\":\"2021\"}}',now()-interval '1 day',now(),now()-interval '1 day','import')");
    }

    private static void place(UUID event, UUID team) throws SQLException {
        execute("UPDATE tournament.tournament SET content=content||'{\"placements\":[{\"place\":\"4\",\"teamId\":\""
                + team + "\"}]}' WHERE id='" + event + "'");
    }

    private static void plan(UUID event, UUID entrant) throws SQLException {
        execute("INSERT INTO tournament.competition_plan (id,version,content,published_snapshot,published_at,updated_at,"
                + "edited_by) VALUES ('" + event + "',0,'{\"entrants\":[{\"teamId\":\"" + entrant
                + "\"}]}','{\"teams\":{\""
                + entrant
                + "\":{\"code\":\"z9-gaming\",\"name\":\"Z9 Gaming\",\"aliases\":[]}}}',now(),now(),'import')");
    }

    private static void player(UUID id) throws SQLException {
        execute("INSERT INTO tournament.player (id,version,code,name,content,created_at,updated_at,edited_by) VALUES ('"
                + id + "',0,'" + id + "','x','{\"nickname\":\"x\"}',now(),now(),'import')");
    }

    private static void line(UUID event, UUID player) throws SQLException {
        execute("INSERT INTO tournament.roster_membership (id,version,tournament_id,team_id,player_id,content,"
                + "created_at,updated_at,edited_by) VALUES (gen_random_uuid(),0,'" + event + "','" + Z9 + "','" + player
                + "','{\"teamId\":\"" + Z9 + "\"}',now(),now(),'import')");
    }

    private static String step(UUID event, String title, String role, UUID team) throws SQLException {
        return "{\"title\":\"" + title + "\",\"role\":\"" + role + "\",\"tournamentId\":\"" + event
                + "\",\"relatedPageId\":\"" + value("SELECT id FROM community.page WHERE entity_id='" + team + "'")
                + "\"}";
    }

    private static void career(String code, UUID player, String steps) throws SQLException {
        page("PLAYER", code, player, "{\"name\":\"x\",\"history\":[" + steps + "]}");
    }

    private static void page(String kind, String code, UUID entity, String content) throws SQLException {
        execute("INSERT INTO community.page (id,version,code,kind,entity_id,content,published_content,updated_at) "
                + "VALUES (gen_random_uuid(),0,'" + code + "','" + kind + "','" + entity + "','" + content + "','"
                + content + "',now())");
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
