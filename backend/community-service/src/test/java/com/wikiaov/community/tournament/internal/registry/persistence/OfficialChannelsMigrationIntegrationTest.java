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
 * V041 links the channel that carried a tournament's broadcast and moves its matches and games to that broadcast,
 * keeping the re-stream among their other videos, in the drafts and in every published copy.
 */
@DockerBacked
class OfficialChannelsMigrationIntegrationTest {
    /** Throne of Glory 2017, which linked no channel. */
    private static final String THRONE = "d01bc3d9-0a8b-4330-898f-9de620e2fe4a";
    /** RoV Major League 2017, which already links its second channel in another spelling. */
    private static final String MAJOR = "7bc31c31-e45f-4f5d-85c5-ee9a92daf6b4";
    /** A match of Throne of Glory on a re-stream. */
    private static final String MATCH = "31315d15-bd29-46f9-a347-0c607ffa385f";
    /** A match an editor gave another video after the audit. */
    private static final String EDITED = "62ad5f16-e3d9-4ab8-95d9-b41094aaf898";
    /** A game of MATCH without a video of its own. */
    private static final String FIRST_GAME = "7046cf5d-2a62-4237-90fb-3c1a73dc3355";
    /** A published game of MATCH whose video is an empty address. */
    private static final String THIRD_GAME = "1eea7339-5c65-472d-b0d8-2f5f9c2928c8";
    /** A game of EDITED an editor gave a video after the audit. */
    private static final String EDITED_GAME = "17c939ec-3189-4aa9-9f48-a6b82f8fce67";
    private static final String RESTREAM = youtube("lCR5K4yyUQY");
    private static final String OFFICIAL = youtube("7Xup7-6beRI");
    private static final String VIETNAM = "https://www.youtube.com/channel/UCpnQwjzvDm1MOMtZV2zkVpA";
    private static final String LIQUIPEDIA = "{\"label\":\"Liquipedia\",\"url\":\"https://liquipedia.net/x\"}";
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();
    private static String url;

    @BeforeAll
    static void migrate() throws SQLException {
        DATABASE.start();
        url = DATABASE.getJdbcUrl();
        flyway("40").migrate();
        tournament(THRONE, "tog", "{\"name\":\"ToG\",\"links\":[" + LIQUIPEDIA + "]}");
        tournament(MAJOR, "rml", "{\"name\":\"RML\",\"links\":[{\"label\":\"YouTube\",\"url\":"
                + "\"https://www.youtube.com/channel/ucmj2nwd9znfjw2pyxaeuv7q/videos\"}]}");
        series(MATCH, 4, "{\"sourceUrl\":\"" + RESTREAM + "\",\"note\":\"kept\",\"otherVideos\":[{\"url\":\""
                + OFFICIAL + "\",\"label\":null},{\"url\":\"https://example.test/a\",\"label\":\"A\"}]}");
        series(EDITED, 2, "{\"sourceUrl\":\"" + youtube("edited00000") + "\"}");
        game(FIRST_GAME, MATCH, 1, "{\"number\":1}", null);
        game(THIRD_GAME, MATCH, 3, "{\"number\":3,\"sourceUrl\":\"\"}",
                "{\"content\":{\"number\":3},\"series\":{\"sourceUrl\":\"" + RESTREAM + "\"}}");
        game(EDITED_GAME, EDITED, 1, "{\"number\":1,\"sourceUrl\":\"" + youtube("mine0000000") + "\"}", null);
        execute("INSERT INTO tournament.competition_plan (id,version,content,published_snapshot,published_at,"
                + "updated_at,edited_by) VALUES ('" + THRONE + "',5,'{}','{\"plan\":{},\"tournament\":{\"name\":"
                + "\"ToG\",\"links\":[" + LIQUIPEDIA + "]},\"series\":{\"" + MATCH + "\":{\"code\":\"" + MATCH
                + "\",\"sourceUrl\":\"" + RESTREAM + "\"}}}',now(),now(),'import')");
        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aTournamentLinksTheChannelAfterItsOtherLinks() throws SQLException {
        String tournament = "FROM tournament.tournament WHERE id='" + THRONE + "'";

        assertThat(value("SELECT content->>'links' " + tournament))
                .isEqualTo("[{\"url\": \"https://liquipedia.net/x\", "
                        + "\"label\": \"Liquipedia\"}, {\"url\": \"" + VIETNAM + "\", \"label\": \"YouTube\"}]");
        assertThat(value("SELECT CAST(version AS text) " + tournament)).isEqualTo("1");
    }

    @Test
    void thePublishedPlanShowsTheLinkToo() throws SQLException {
        assertThat(
                value("SELECT published_snapshot->'tournament'->'links'->1->>'url' FROM tournament.competition_plan"))
                .isEqualTo(VIETNAM);
        assertThat(value("SELECT CAST(version AS text) FROM tournament.competition_plan")).isEqualTo("5");
    }

    @Test
    void aTournamentThatLinksTheChannelAlreadyIsLeftAlone() throws SQLException {
        String tournament = "FROM tournament.tournament WHERE id='" + MAJOR + "'";

        assertThat(value("SELECT jsonb_array_length(content->'links') " + tournament)).isEqualTo("1");
        assertThat(value("SELECT CAST(version AS text) " + tournament)).isEqualTo("0");
    }

    @Test
    void aMatchMovesToTheBroadcastAndKeepsTheRestreamFirstAmongItsOtherVideos() throws SQLException {
        String match = "FROM tournament.series WHERE id='" + MATCH + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + match)).isEqualTo(OFFICIAL);
        assertThat(value("SELECT content->>'otherVideos' " + match)).isEqualTo("[{\"url\": \"" + RESTREAM
                + "\", \"label\": \"Ezy傳說聯盟\"}, {\"url\": \"https://example.test/a\", \"label\": \"A\"}]");
        assertThat(value("SELECT content->>'note' " + match)).isEqualTo("kept");
        assertThat(value("SELECT CAST(version AS text) " + match)).isEqualTo("5");
    }

    @Test
    void aGameWithoutAVideoGetsTheBroadcastOfThatGameAndNoOtherVideo() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + FIRST_GAME + "'";

        assertThat(value("SELECT content::text " + game)).doesNotContain("otherVideos");
        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(OFFICIAL);
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("2");
    }

    @Test
    void aPublishedGameChangesInItsFrozenCopyAndKeepsTheNewSeries() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + THIRD_GAME + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("j2r92rYUwUs"));
        assertThat(value("SELECT published_snapshot->'content'->>'sourceUrl' " + game))
                .isEqualTo(youtube("j2r92rYUwUs"));
        assertThat(value("SELECT published_snapshot->'series'->>'sourceUrl' " + game)).isEqualTo(OFFICIAL);
    }

    @Test
    void theSeriesOfThePublishedPlanChanges() throws SQLException {
        assertThat(value("SELECT published_snapshot->'series'->'" + MATCH + "'->>'sourceUrl' "
                + "FROM tournament.competition_plan")).isEqualTo(OFFICIAL);
    }

    @Test
    void rowsAnEditorChangedSinceAreLeftAlone() throws SQLException {
        assertThat(value("SELECT content::text FROM tournament.series WHERE id='" + EDITED + "'"))
                .doesNotContain("otherVideos").contains("edited00000");
        assertThat(value("SELECT CAST(version AS text) FROM tournament.series WHERE id='" + EDITED + "'"))
                .isEqualTo("2");
        assertThat(value("SELECT content->>'sourceUrl' FROM tournament.game WHERE id='" + EDITED_GAME + "'"))
                .isEqualTo(youtube("mine0000000"));
    }

    private static String youtube(String id) {
        return "https://www.youtube.com/watch?v=" + id;
    }

    private static void tournament(String id, String code, String content) throws SQLException {
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + id + "',0,'" + code + "','" + code + "','" + content + "',now(),now(),'import')");
    }

    private static void series(String id, int version, String videos) throws SQLException {
        String content = "{\"code\":\"" + id + "\",\"tournamentId\":\"" + THRONE + "\"," + videos.substring(1);
        execute("INSERT INTO tournament.series (id,version,code,name,content,created_at,updated_at,edited_by) VALUES ('"
                + id + "'," + version + ",'" + id + "','" + id + "','" + content + "',now(),now(),'import')");
    }

    private static void game(String id, String series, int number, String content, String snapshot)
            throws SQLException {
        String frozen = snapshot == null ? "NULL" : "'" + snapshot + "'";
        String publishedAt = snapshot == null ? "NULL" : "now()";
        execute("INSERT INTO tournament.game (id,version,series_id,game_number,content,published_snapshot,"
                + "published_at,created_at,updated_at,edited_by) VALUES ('" + id + "',1,'" + series + "'," + number
                + ",'" + content + "'," + frozen + "," + publishedAt + ",now(),now(),'import')");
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
