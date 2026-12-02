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
 * V042 moves matches and games to a video their own match already uses, keeping the old one first among their other
 * videos, in the drafts and in every published copy, and leaves rows that record a second of their video.
 */
@DockerBacked
class OfficialSameMatchVideosMigrationIntegrationTest {
    private static final String TOURNAMENT = "e05ea36a-ea16-4aba-9c4e-f8473f7553b3";
    /** A match on a re-stream whose own games use the official video. */
    private static final String MATCH = "1c019200-09ba-4b3e-8414-1badee457546";
    /** A game of MATCH that already keeps ten other videos. */
    private static final String FULL = "4ac0bbab-599a-4ab1-b41d-496ebf88bcaf";
    /** A game of MATCH an editor gave another video after the audit. */
    private static final String EDITED = "ba8b2c9c-f215-4011-adbe-4e59773e5972";
    /** A game of MATCH that records where it starts in its video. */
    private static final String MARKED = "326088d3-fccd-4c9f-9759-674704fca35e";
    /** A published game of MATCH. */
    private static final String PUBLISHED = "dc15dc7b-6393-4647-a6c0-db9a35d44e59";
    private static final String MATCH_OLD = youtube("yuqYbNk-O8U");
    private static final String MATCH_NEW = youtube("Jk34zg3Uw4k");
    private static final String GAME_OLD = youtube("pbNNaQX4XL8");
    private static final String GAME_NEW = youtube("Och-BwmbDhw");
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();
    private static String url;

    @BeforeAll
    static void migrate() throws SQLException {
        DATABASE.start();
        url = DATABASE.getJdbcUrl();
        flyway("41").migrate();
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + TOURNAMENT + "',0,'aic','aic','{\"name\":\"AIC\"}',now(),now(),'import')");
        series(MATCH, 3, "{\"sourceUrl\":\"" + MATCH_OLD + "\",\"note\":\"kept\",\"otherVideos\":[{\"url\":\""
                + MATCH_NEW + "\",\"label\":null},{\"url\":\"https://example.test/a\",\"label\":\"A\"}]}");
        game(MARKED, MATCH, 1, "{\"number\":1,\"sourceUrl\":\"" + youtube("kk_JtWO_ksk")
                + "\",\"sourceTimestampSeconds\":95}", null);
        game(PUBLISHED, MATCH, 2, "{\"number\":2,\"sourceUrl\":\"" + GAME_OLD + "\"}",
                "{\"content\":{\"number\":2,\"sourceUrl\":\"" + GAME_OLD + "\"},\"series\":{\"sourceUrl\":\""
                        + MATCH_OLD + "\"}}");
        String ten = IntStream.range(0, 10)
                .mapToObj(index -> "{\"url\":\"https://example.test/" + index + "\",\"label\":null}")
                .collect(Collectors.joining(","));
        game(FULL, MATCH, 3, "{\"number\":3,\"sourceUrl\":\"" + youtube("xLygUH4fs80") + "\",\"otherVideos\":["
                + ten + "]}", null);
        game(EDITED, MATCH, 4, "{\"number\":4,\"sourceUrl\":\"" + youtube("edited00000") + "\"}", null);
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
    void aMatchMovesToTheVideoOfItsGamesAndKeepsTheOldOneFirstAmongItsOtherVideos() throws SQLException {
        String match = "FROM tournament.series WHERE id='" + MATCH + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + match)).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT content->>'otherVideos' " + match)).isEqualTo("[{\"url\": \"" + MATCH_OLD
                + "\", \"label\": \"Garena Liên Quân Mobile\"}, {\"url\": \"https://example.test/a\", "
                + "\"label\": \"A\"}]");
        assertThat(value("SELECT content->>'note' " + match)).isEqualTo("kept");
        assertThat(value("SELECT CAST(version AS text) " + match)).isEqualTo("4");
    }

    @Test
    void theOtherVideosKeepAtMostTen() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + FULL + "'";

        assertThat(value("SELECT CAST(jsonb_array_length(content->'otherVideos') AS text) " + game)).isEqualTo("10");
        assertThat(value("SELECT content->'otherVideos'->0->>'label' " + game)).isEqualTo("Garena 傳說對決");
        assertThat(value("SELECT content->'otherVideos'->9->>'url' " + game)).isEqualTo("https://example.test/8");
        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("F4oWEvlugvw"));
    }

    @Test
    void aPublishedGameChangesInItsFrozenCopyAndKeepsTheNewSeries() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + PUBLISHED + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(GAME_NEW);
        assertThat(value("SELECT published_snapshot->'content'->>'sourceUrl' " + game)).isEqualTo(GAME_NEW);
        assertThat(value("SELECT published_snapshot->'content'->'otherVideos'->0->>'url' " + game)).isEqualTo(GAME_OLD);
        assertThat(value("SELECT published_snapshot->'series'->>'sourceUrl' " + game)).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("2");
    }

    @Test
    void theSeriesOfThePublishedPlanChanges() throws SQLException {
        assertThat(value("SELECT published_snapshot->'series'->'" + MATCH + "'->>'sourceUrl' "
                + "FROM tournament.competition_plan")).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT CAST(version AS text) FROM tournament.competition_plan")).isEqualTo("7");
    }

    @Test
    void aGameThatRecordsASecondOfItsVideoIsLeftAlone() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + MARKED + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("kk_JtWO_ksk"));
        assertThat(value("SELECT content::text " + game)).doesNotContain("otherVideos");
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("1");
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
