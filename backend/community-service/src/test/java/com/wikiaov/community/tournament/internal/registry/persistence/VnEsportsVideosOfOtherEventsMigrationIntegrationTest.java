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
 * V044 makes the LQ Mobile eSports-Garena broadcast the main video of matches and games another region hosted and
 * broadcast, keeping the old video first among the other videos under its channel's name, in the drafts and in every
 * published copy. A row that records a second of its video, or that an editor changed since, keeps its video.
 */
@DockerBacked
class VnEsportsVideosOfOtherEventsMigrationIntegrationTest {
    private static final String TOURNAMENT = "1ce36ea6-7011-4299-bba3-04551c4676aa";
    /** A match on a re-stream of the Vietnamese publisher's main channel. */
    private static final String MATCH = "cc0703dd-5662-4b9b-ac0a-ceb9b161059a";
    /** A published game on the Thai stream of its day. */
    private static final String PUBLISHED = "f7fc99bf-0a5c-48d8-a378-83b3c2c5dca3";
    /** A game on the Arena of Valor video of its match at the second it starts. */
    private static final String TIMED = "c80430f4-4605-4703-970f-45de79bcf213";
    /** A game that records where it starts in its video. */
    private static final String MARKED = "bbc9174c-b76a-4044-a113-3c27cac35b04";
    /** A game that already keeps ten other videos. */
    private static final String FULL = "bdbb05a9-2d9b-4062-be7a-779d07f925bf";
    /** A game an editor gave another video after the audit. */
    private static final String EDITED = "a255bbb6-c21b-48fd-874c-a611d756302c";
    private static final String MATCH_OLD = youtube("4m-9tgG2gyI");
    private static final String MATCH_NEW = youtube("kjiLz1lbjJA");
    private static final String THAI = youtube("xK2785V4RVM");
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();
    private static String url;

    @BeforeAll
    static void migrate() throws SQLException {
        DATABASE.start();
        url = DATABASE.getJdbcUrl();
        flyway("43").migrate();
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + TOURNAMENT + "',0,'aic','aic','{\"name\":\"AIC\"}',now(),now(),'import')");
        series(MATCH, 3, "{\"sourceUrl\":\"" + MATCH_OLD + "\",\"note\":\"kept\",\"otherVideos\":[{\"url\":"
                + "\"https://youtu.be/kjiLz1lbjJA?t=5\",\"label\":null},{\"url\":\"https://example.test/a\","
                + "\"label\":\"A\"}]}");
        game(PUBLISHED, 1, "{\"number\":1,\"sourceUrl\":\"" + THAI + "\"}",
                "{\"content\":{\"number\":1,\"sourceUrl\":\"" + THAI + "\"},\"series\":{\"sourceUrl\":\"" + MATCH_OLD
                        + "\"}}");
        game(TIMED, 2, "{\"number\":2,\"sourceUrl\":\"https://youtu.be/DZeSNd2nWqQ?t=5846\"}", null);
        game(MARKED, 3, "{\"number\":3,\"sourceUrl\":\"" + THAI + "\",\"sourceTimestampSeconds\":120}", null);
        String ten = IntStream.range(0, 10)
                .mapToObj(index -> "{\"url\":\"https://example.test/" + index + "\",\"label\":null}")
                .collect(Collectors.joining(","));
        game(FULL, 4, "{\"number\":4,\"sourceUrl\":\"" + youtube("6VGnzi1xZRI") + "\",\"otherVideos\":[" + ten + "]}",
                null);
        game(EDITED, 5, "{\"number\":5,\"sourceUrl\":\"" + youtube("edited00000") + "\"}", null);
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
    void aMatchMovesToTheVnVideoAndListsTheOldOneFirst() throws SQLException {
        String match = "FROM tournament.series WHERE id='" + MATCH + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + match)).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT content->>'otherVideos' " + match)).isEqualTo("[{\"url\": \"" + MATCH_OLD
                + "\", \"label\": \"Garena Liên Quân Mobile\"}, {\"url\": \"https://example.test/a\", \"label\": "
                + "\"A\"}]");
        assertThat(value("SELECT content->>'note' " + match)).isEqualTo("kept");
        assertThat(value("SELECT CAST(version AS text) " + match)).isEqualTo("4");
    }

    @Test
    void aPublishedGameMovesInItsDraftAndItsFrozenCopies() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + PUBLISHED + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("8qzF127arzI"));
        assertThat(value("SELECT content->>'otherVideos' " + game))
                .isEqualTo("[{\"url\": \"" + THAI + "\", \"label\": \"Garena RoV Thailand\"}]");
        assertThat(value("SELECT published_snapshot->'content'->>'sourceUrl' " + game))
                .isEqualTo(youtube("8qzF127arzI"));
        assertThat(value("SELECT published_snapshot->'series'->>'sourceUrl' " + game)).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("2");
    }

    @Test
    void aGameKeepsTheOldLinkWithItsSecond() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + TIMED + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("6xquyDD7M60"));
        assertThat(value("SELECT content->'otherVideos'->0->>'url' " + game))
                .isEqualTo("https://youtu.be/DZeSNd2nWqQ?t=5846");
        assertThat(value("SELECT content->'otherVideos'->0->>'label' " + game)).isEqualTo("Arena of Valor");
    }

    @Test
    void aGameThatRecordsASecondOfItsVideoKeepsIt() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + MARKED + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(THAI);
        assertThat(value("SELECT content::text " + game)).doesNotContain("otherVideos");
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("1");
    }

    @Test
    void theOtherVideosKeepAtMostTen() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + FULL + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("GWC7k6yOqaw"));
        assertThat(value("SELECT CAST(jsonb_array_length(content->'otherVideos') AS text) " + game)).isEqualTo("10");
        assertThat(value("SELECT content->'otherVideos'->0->>'label' " + game)).isEqualTo("Garena RoV Thailand");
        assertThat(value("SELECT content->'otherVideos'->9->>'url' " + game)).isEqualTo("https://example.test/8");
    }

    @Test
    void theSeriesOfThePublishedPlanChanges() throws SQLException {
        String series = "FROM tournament.competition_plan";

        assertThat(value("SELECT published_snapshot->'series'->'" + MATCH + "'->>'sourceUrl' " + series))
                .isEqualTo(MATCH_NEW);
        assertThat(value("SELECT published_snapshot->'series'->'" + MATCH + "'->'otherVideos'->0->>'url' " + series))
                .isEqualTo(MATCH_OLD);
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
