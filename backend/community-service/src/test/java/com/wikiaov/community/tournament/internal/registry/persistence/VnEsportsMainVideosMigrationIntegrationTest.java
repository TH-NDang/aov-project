package com.wikiaov.community.tournament.internal.registry.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.testsupport.DockerBacked;
import com.wikiaov.community.testsupport.PostgresTestConfiguration;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * V043 makes the LQ Mobile eSports-Garena broadcast the main video and adds the Arena of Valor stream among the other
 * videos, keeping the old video first, in the drafts and in every published copy. A row that records a second of its
 * video keeps it and only adds the stream.
 */
@DockerBacked
class VnEsportsMainVideosMigrationIntegrationTest {
    private static final String TOURNAMENT = "e05ea36a-ea16-4aba-9c4e-f8473f7553b3";
    /** A match on a Thai re-stream that moves to the VN stream of its day. */
    private static final String MATCH = "5a691966-b5ef-4b20-af40-5e15a4fb8464";
    /** A published game that already plays the VN video and only adds the Arena of Valor stream. */
    private static final String ADDED = "5d2937cf-1c9c-4d85-a5c8-91864c8e6b56";
    /** A game that already lists the Arena of Valor stream among its other videos. */
    private static final String LISTED = "d6b54b8b-889b-4ab1-8d19-d5ec7150e235";
    /** A game on the Arena of Valor stream at the second it starts. */
    private static final String TIMED = "85a3043a-4c72-4aac-83fd-b8b330bc21fd";
    /** A game that records where it starts in its video. */
    private static final String MARKED = "36b46eed-3ba6-4911-87d9-3df7c907f73b";
    /** A game that already keeps ten other videos. */
    private static final String FULL = "95ce9b95-a79f-44ca-bfdd-1b02d8a5deca";
    /** A game an editor gave another video after the audit. */
    private static final String EDITED = "076f48b7-529c-4914-9720-670b4ebf7070";
    private static final String MATCH_OLD = youtube("sjdBcVUTMmI");
    private static final String MATCH_NEW = youtube("dRRSlwgI9-I");
    private static final String MATCH_AOV = youtube("G-g4nHJS2uU");
    private static final String TAIWAN = youtube("7kLKa7GE9Sg");
    private static final String TAIWAN_AOV = youtube("v9K4bMW3QHg");
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();
    private static String url;

    @BeforeAll
    static void migrate() throws SQLException {
        DATABASE.start();
        url = DATABASE.getJdbcUrl();
        flyway("42").migrate();
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + TOURNAMENT + "',0,'aic','aic','{\"name\":\"AIC\"}',now(),now(),'import')");
        series(MATCH, 3, "{\"sourceUrl\":\"" + MATCH_OLD + "\",\"note\":\"kept\",\"otherVideos\":[{\"url\":"
                + "\"https://youtu.be/dRRSlwgI9-I?t=5\",\"label\":null},{\"url\":\"https://example.test/a\","
                + "\"label\":\"A\"}]}");
        game(ADDED, 1, "{\"number\":1,\"sourceUrl\":\"" + youtube("P9mBFLj3r0U") + "\",\"otherVideos\":[{\"url\":"
                + "\"https://example.test/b\",\"label\":\"B\"}]}",
                "{\"content\":{\"number\":1,\"sourceUrl\":\"" + youtube("P9mBFLj3r0U") + "\"},\"series\":{"
                        + "\"sourceUrl\":\"" + MATCH_OLD + "\"}}");
        game(LISTED, 2, "{\"number\":2,\"sourceUrl\":\"" + youtube("wMxaJEnEf50") + "\",\"otherVideos\":[{\"url\":"
                + "\"https://youtu.be/jDZHN7iIZqY?t=3600\",\"label\":\"AoV\"}]}", null);
        game(TIMED, 3, "{\"number\":3,\"sourceUrl\":\"https://youtu.be/siIpXuzO_JU?t=14998\"}", null);
        game(MARKED, 4, "{\"number\":4,\"sourceUrl\":\"" + TAIWAN + "\",\"sourceTimestampSeconds\":120}", null);
        String ten = IntStream.range(0, 10)
                .mapToObj(index -> "{\"url\":\"https://example.test/" + index + "\",\"label\":null}")
                .collect(Collectors.joining(","));
        game(FULL, 5, "{\"number\":5,\"sourceUrl\":\"" + TAIWAN + "\",\"otherVideos\":[" + ten + "]}", null);
        game(EDITED, 6, "{\"number\":6,\"sourceUrl\":\"" + youtube("edited00000") + "\"}", null);
        execute("INSERT INTO tournament.competition_plan (id,version,content,published_snapshot,published_at,"
                + "updated_at,edited_by) VALUES ('" + TOURNAMENT + "',7,'{}','{\"plan\":{},\"tournament\":{},"
                + "\"series\":{\"" + MATCH + "\":{\"code\":\"" + MATCH + "\",\"sourceUrl\":\"" + MATCH_OLD
                + "\"}}}',now(),now(),'import')");
        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aMatchMovesToTheVnStreamAndListsTheOldOneThenTheArenaOfValorOne() throws SQLException {
        String match = "FROM tournament.series WHERE id='" + MATCH + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + match)).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT content->>'otherVideos' " + match)).isEqualTo("[{\"url\": \"" + MATCH_OLD
                + "\", \"label\": \"Garena RoV Thailand\"}, {\"url\": \"" + MATCH_AOV + "\", \"label\": "
                + "\"Arena of Valor\"}, {\"url\": \"https://example.test/a\", \"label\": \"A\"}]");
        assertThat(value("SELECT content->>'note' " + match)).isEqualTo("kept");
        assertThat(value("SELECT CAST(version AS text) " + match)).isEqualTo("4");
    }

    @Test
    void aGameOnTheVnVideoKeepsItAndAddsTheArenaOfValorStreamFirst() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + ADDED + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("P9mBFLj3r0U"));
        assertThat(value("SELECT content->'otherVideos'->0->>'url' " + game)).isEqualTo(youtube("-lIoxcWuBLE"));
        assertThat(value("SELECT content->'otherVideos'->0->>'label' " + game)).isEqualTo("Arena of Valor");
        assertThat(value("SELECT content->'otherVideos'->1->>'url' " + game)).isEqualTo("https://example.test/b");
        assertThat(value("SELECT published_snapshot->'content'->'otherVideos'->0->>'url' " + game))
                .isEqualTo(youtube("-lIoxcWuBLE"));
        assertThat(value("SELECT published_snapshot->'series'->>'sourceUrl' " + game)).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("2");
    }

    @Test
    void aGameThatAlreadyListsTheStreamIsLeftAlone() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + LISTED + "'";

        assertThat(value("SELECT CAST(jsonb_array_length(content->'otherVideos') AS text) " + game)).isEqualTo("1");
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("1");
    }

    @Test
    void aGameKeepsItsMomentInTheNewStream() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + TIMED + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("DhO0draPIR4") + "&t=15819s");
        assertThat(value("SELECT content->'otherVideos'->0->>'url' " + game))
                .isEqualTo("https://youtu.be/siIpXuzO_JU?t=14998");
        assertThat(value("SELECT CAST(jsonb_array_length(content->'otherVideos') AS text) " + game)).isEqualTo("1");
    }

    @Test
    void aGameThatRecordsASecondOfItsVideoKeepsItAndAddsTheStream() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + MARKED + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(TAIWAN);
        assertThat(value("SELECT content->>'otherVideos' " + game))
                .isEqualTo("[{\"url\": \"" + TAIWAN_AOV + "\", \"label\": \"Arena of Valor\"}]");
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("2");
    }

    @Test
    void theOtherVideosKeepAtMostTen() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + FULL + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("1YYgtzXMPrI"));
        assertThat(value("SELECT CAST(jsonb_array_length(content->'otherVideos') AS text) " + game)).isEqualTo("10");
        assertThat(value("SELECT content->'otherVideos'->0->>'label' " + game)).isEqualTo("Garena 傳說對決");
        assertThat(value("SELECT content->'otherVideos'->1->>'url' " + game)).isEqualTo(TAIWAN_AOV);
        assertThat(value("SELECT content->'otherVideos'->9->>'url' " + game)).isEqualTo("https://example.test/7");
    }

    @Test
    void theSeriesOfThePublishedPlanChanges() throws SQLException {
        String series = "FROM tournament.competition_plan";

        assertThat(value("SELECT published_snapshot->'series'->'" + MATCH + "'->>'sourceUrl' " + series))
                .isEqualTo(MATCH_NEW);
        assertThat(value("SELECT published_snapshot->'series'->'" + MATCH + "'->'otherVideos'->1->>'url' " + series))
                .isEqualTo(MATCH_AOV);
        assertThat(value("SELECT CAST(version AS text) " + series)).isEqualTo("7");
    }

    @Test
    void aGameAnEditorChangedSinceIsLeftAlone() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + EDITED + "'";

        assertThat(value("SELECT content::text " + game)).doesNotContain("otherVideos").contains("edited00000");
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("1");
    }

    private static String youtube(String id) {
        return "https://www.youtube.com/watch?v=" + id;
    }

    private static void series(String id, int version, String videos) throws SQLException {
        String content = "{\"code\":\"" + id + "\",\"tournamentId\":\"" + TOURNAMENT + "\"," + videos.substring(1);
        execute("INSERT INTO tournament.series (id,version,code,name,content,created_at,updated_at,edited_by) VALUES ('"
                + id + "'," + version + ",'" + id + "','" + id + "','" + content + "',now(),now(),'import')");
    }

    private static void game(String id, int number, String content, String snapshot) throws SQLException {
        String frozen = snapshot == null ? "NULL" : "'" + snapshot + "'";
        String publishedAt = snapshot == null ? "NULL" : "now()";
        execute("INSERT INTO tournament.game (id,version,series_id,game_number,content,published_snapshot,"
                + "published_at,created_at,updated_at,edited_by) VALUES ('" + id + "',1,'" + MATCH + "'," + number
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
