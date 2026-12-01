package com.wikiaov.community.tournament.internal.registry.persistence;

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

/**
 * V040 moves matches and games whose video was a re-stream to the organizer's own broadcast, keeping the re-stream
 * among their other videos, in the drafts and in every published copy.
 */
@DockerBacked
class OfficialVideosMigrationIntegrationTest {
    private static final String TOURNAMENT = "11111111-1111-1111-1111-111111111111";
    /** Two matches of one day that carried the same re-stream (RPL 2026 Summer, week 7). */
    private static final String FIRST = "ddb0c454-9498-49b9-9280-a55ef0a0e47a";
    private static final String SECOND = "9f5fa09b-af4b-488a-bcfb-4e18e41d9ee1";
    /** A match that already listed the official video among its other videos. */
    private static final String LISTED = "d89a0cc2-f084-497a-b3eb-bf7e519fb33d";
    /** A match an editor gave another video after the audit. */
    private static final String EDITED = "a28e5a1d-908f-4183-95e1-f98449b71078";
    /** A published game of LISTED, itself on a re-stream. */
    private static final String GAME = "1d09de39-5729-4dd8-b5c6-5c9b43106072";
    /** A published game of FIRST on the official video already. */
    private static final String OWN_GAME = "22222222-2222-2222-2222-222222222222";
    private static final String RESTREAM = youtube("C_D-Uic6H7Y");
    private static final String OFFICIAL = youtube("zSbnD-naqS4");
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();
    private static String url;

    @BeforeAll
    static void migrate() throws SQLException {
        DATABASE.start();
        url = DATABASE.getJdbcUrl();
        flyway("39").migrate();
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + TOURNAMENT
                + "',0,'rpl','RPL','{\"code\":\"rpl\",\"name\":\"RPL\"}',now(),now(),'import')");
        series(FIRST, 3, "{\"sourceUrl\":\"" + RESTREAM + "\",\"note\":\"kept\"}");
        series(SECOND, 1, "{\"sourceUrl\":\"" + RESTREAM + "\"}");
        series(LISTED, 1, "{\"sourceUrl\":\"" + youtube("ufF8S3MZMeY") + "\",\"otherVideos\":[{\"url\":\""
                + youtube("Xq19Mkao8DA") + "\",\"label\":null},{\"url\":\"https://example.test/a\",\"label\":\"A\"}]}");
        series(EDITED, 5, "{\"sourceUrl\":\"" + youtube("edited00000") + "\"}");
        game(GAME, LISTED, youtube("NjG0LE-HUfo"), youtube("ufF8S3MZMeY"));
        game(OWN_GAME, FIRST, OFFICIAL, RESTREAM);
        execute("INSERT INTO tournament.competition_plan (id,version,content,published_snapshot,published_at,"
                + "updated_at,edited_by) VALUES ('" + TOURNAMENT + "',7,'{}','{\"plan\":{},\"series\":{"
                + published(FIRST, RESTREAM) + "," + published(SECOND, RESTREAM) + ","
                + published(LISTED, youtube("ufF8S3MZMeY")) + "," + published(EDITED, youtube("UhKWKEWq03c"))
                + "}}',now(),now(),'import')");
        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aMatchMovesToTheOfficialVideoAndKeepsTheRestreamUnderItsChannel() throws SQLException {
        assertThat(value("SELECT content->>'sourceUrl' FROM tournament.series WHERE id='" + FIRST + "'"))
                .isEqualTo(OFFICIAL);
        assertThat(value("SELECT content->>'otherVideos' FROM tournament.series WHERE id='" + FIRST + "'"))
                .isEqualTo("[{\"url\": \"" + RESTREAM + "\", \"label\": \"HẢI PHONG - HỎNG FILE\"}]");
        assertThat(value("SELECT content->>'note' FROM tournament.series WHERE id='" + FIRST + "'"))
                .isEqualTo("kept");
        assertThat(value("SELECT CAST(version AS text) FROM tournament.series WHERE id='" + FIRST + "'"))
                .isEqualTo("4");
    }

    @Test
    void theOfficialVideoLeavesTheOtherVideosAndTheOthersStay() throws SQLException {
        assertThat(value("SELECT content->>'otherVideos' FROM tournament.series WHERE id='" + LISTED + "'"))
                .isEqualTo("[{\"url\": \"" + youtube("ufF8S3MZMeY") + "\", \"label\": \"HẢI PHONG - HỎNG FILE\"}, "
                        + "{\"url\": \"https://example.test/a\", \"label\": \"A\"}]");
    }

    @Test
    void aMatchAnEditorChangedSinceIsLeftAlone() throws SQLException {
        assertThat(value("SELECT content::text FROM tournament.series WHERE id='" + EDITED + "'"))
                .doesNotContain("otherVideos").contains("edited00000");
        assertThat(value("SELECT CAST(version AS text) FROM tournament.series WHERE id='" + EDITED + "'"))
                .isEqualTo("5");
    }

    @Test
    void aPublishedGameChangesInItsDraftAndItsFrozenCopy() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + GAME + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("Xq19Mkao8DA"));
        assertThat(value("SELECT published_snapshot->'content'->>'sourceUrl' " + game))
                .isEqualTo(youtube("Xq19Mkao8DA"));
        assertThat(value("SELECT published_snapshot->'content'->'otherVideos'->0->>'label' " + game))
                .isEqualTo("Fluffy Meows");
        assertThat(value("SELECT published_snapshot->'series'->>'sourceUrl' " + game))
                .isEqualTo(youtube("Xq19Mkao8DA"));
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("3");
    }

    @Test
    void aGameOnTheOfficialVideoKeepsItsOwnAndGetsTheNewSeries() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + OWN_GAME + "'";

        assertThat(value("SELECT content::text " + game)).doesNotContain("otherVideos");
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("4");
        assertThat(value("SELECT published_snapshot->'series'->>'sourceUrl' " + game)).isEqualTo(OFFICIAL);
    }

    @Test
    void everySeriesOfThePublishedPlanChanges() throws SQLException {
        String series = "SELECT published_snapshot->'series'->'%s'->>'sourceUrl' FROM tournament.competition_plan";

        assertThat(value(series.formatted(FIRST))).isEqualTo(OFFICIAL);
        assertThat(value(series.formatted(SECOND))).isEqualTo(OFFICIAL);
        assertThat(value(series.formatted(LISTED))).isEqualTo(youtube("Xq19Mkao8DA"));
        assertThat(value(series.formatted(EDITED))).isEqualTo(youtube("UhKWKEWq03c"));
        assertThat(value("SELECT CAST(version AS text) FROM tournament.competition_plan")).isEqualTo("7");
    }

    private static String youtube(String id) {
        return "https://www.youtube.com/watch?v=" + id;
    }

    private static String published(String id, String video) {
        return "\"" + id + "\":{\"code\":\"" + id + "\",\"sourceUrl\":\"" + video + "\"}";
    }

    private static void series(String id, int version, String videos) throws SQLException {
        String content = "{\"code\":\"" + id + "\",\"tournamentId\":\"" + TOURNAMENT + "\","
                + videos.substring(1);
        execute("INSERT INTO tournament.series (id,version,code,name,content,created_at,updated_at,edited_by) VALUES ('"
                + id + "'," + version + ",'" + id + "','" + id + "','" + content + "',now(),now(),'import')");
    }

    private static void game(String id, String series, String video, String seriesVideo) throws SQLException {
        String content = "{\"seriesId\":\"" + series + "\",\"number\":1,\"sourceUrl\":\"" + video + "\"}";
        String snapshot = "{\"content\":" + content + ",\"series\":{\"code\":\"" + series + "\",\"sourceUrl\":\""
                + seriesVideo + "\"}}";
        int version = id.equals(GAME) ? 2 : 4;
        execute("INSERT INTO tournament.game (id,version,series_id,game_number,content,published_snapshot,"
                + "published_at,created_at,updated_at,edited_by) VALUES ('" + id + "'," + version + ",'" + series
                + "',1,'" + content + "','" + snapshot + "',now(),now(),now(),'import')");
    }

    private static Flyway flyway(String target) {
        var configuration = Flyway.configure()
                .dataSource(url, DATABASE.getUsername(), DATABASE.getPassword())
                .locations("classpath:db/migration");
        return target == null ? configuration.load() : configuration.target(target).load();
    }

    private static void execute(String sql) throws SQLException {
        try (var connection = DriverManager.getConnection(url, DATABASE.getUsername(), DATABASE.getPassword());
                var statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    private static String value(String sql) throws SQLException {
        try (var connection = DriverManager.getConnection(url, DATABASE.getUsername(), DATABASE.getPassword());
                var statement = connection.createStatement();
                var rows = statement.executeQuery(sql)) {
            assertThat(rows.next()).isTrue();
            return rows.getString(1);
        }
    }
}
