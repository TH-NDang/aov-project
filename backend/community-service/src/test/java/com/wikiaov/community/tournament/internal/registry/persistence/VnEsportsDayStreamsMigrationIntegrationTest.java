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
 * V045 gives matches and games of international events that had no video the LQ Mobile eSports-Garena stream of their
 * day at the time they start, and moves the ones on another channel's video to it, keeping that video first among the
 * other videos. A match whose link was its Liquipedia page lists no other video. A row that records a second of its
 * video, or that an editor changed since, keeps what it has.
 */
@DockerBacked
class VnEsportsDayStreamsMigrationIntegrationTest {
    private static final String TOURNAMENT = "5d1c2a49-7a31-4f44-9a39-0f1b0de2b6f1";
    /** AIC 2019, HTVC IGP Gaming vs Hong Kong Attitude: its link was its Liquipedia page. */
    private static final String MATCH = "a5082905-f335-4553-bda5-f0c7a93c9772";
    /** AIC 2021, a published game on the Arena of Valor stream of its day. */
    private static final String PUBLISHED = "ab7d7ed1-062b-4964-ae1f-eb9b89a07a08";
    /** AWC 2018 Bootcamp, a game without a link. */
    private static final String CLIP = "3a9c7397-157f-4162-8585-58928ffd0fac";
    /** AIC 2019, a game without a link that records where it starts in its video. */
    private static final String MARKED = "bd4ada54-3f2b-4f94-8252-c3e4796494e3";
    /** AIC 2019, a game without a link that an editor gave one after the audit. */
    private static final String EDITED = "6497eab9-5cc0-4021-bcf6-5ae0f3c04f40";
    private static final String LIQUIPEDIA = "https://liquipedia.net/honorofkings/Arena_of_Valor_International_Championship/2019/Knockout_Stage";
    private static final String MATCH_NEW = youtube("Jcjk6f6KPuI") + "&t=2995s";
    private static final String ARENA_OF_VALOR = youtube("fA6PSp1UimI");
    private static final String TAIWAN = youtube("7-TO1as-FBQ");
    private static final PostgreSQLContainer DATABASE = PostgresTestConfiguration.create();
    private static String url;

    @BeforeAll
    static void migrate() throws SQLException {
        DATABASE.start();
        url = DATABASE.getJdbcUrl();
        flyway("44").migrate();
        execute("INSERT INTO tournament.tournament (id,version,code,name,content,created_at,updated_at,edited_by) "
                + "VALUES ('" + TOURNAMENT + "',0,'aic','aic','{\"name\":\"AIC\"}',now(),now(),'import')");
        series(MATCH, 3, "{\"sourceUrl\":\"" + LIQUIPEDIA + "\",\"note\":\"kept\"}");
        String aov = "{\"number\":1,\"sourceUrl\":\"" + ARENA_OF_VALOR + "\",\"otherVideos\":[{\"url\":\"" + TAIWAN
                + "\",\"label\":\"Garena 傳說對決\"}]}";
        game(PUBLISHED, 1, aov, "{\"content\":" + aov + ",\"series\":{\"sourceUrl\":\"" + LIQUIPEDIA + "\"}}");
        game(CLIP, 2, "{\"number\":2}", null);
        game(MARKED, 3, "{\"number\":3,\"sourceTimestampSeconds\":120}", null);
        game(EDITED, 4, "{\"number\":4,\"sourceUrl\":\"" + youtube("edited00000") + "\"}", null);
        execute("INSERT INTO tournament.competition_plan (id,version,content,published_snapshot,published_at,"
                + "updated_at,edited_by) VALUES ('" + TOURNAMENT + "',7,'{}','{\"plan\":{},\"tournament\":{},"
                + "\"series\":{\"" + MATCH + "\":{\"code\":\"" + MATCH + "\",\"sourceUrl\":\"" + LIQUIPEDIA
                + "\"}}}',now(),now(),'import')");
        flyway(null).migrate();
    }

    @AfterAll
    static void stop() {
        DATABASE.stop();
    }

    @Test
    void aMatchOnItsLiquipediaPageMovesToTheStreamOfItsDayWithNoOtherVideo() throws SQLException {
        String match = "FROM tournament.series WHERE id='" + MATCH + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + match)).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT content::text " + match)).doesNotContain("otherVideos").doesNotContain("liquipedia");
        assertThat(value("SELECT content->>'note' " + match)).isEqualTo("kept");
        assertThat(value("SELECT CAST(version AS text) " + match)).isEqualTo("4");
    }

    @Test
    void aPublishedGameMovesInItsDraftAndItsFrozenCopies() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + PUBLISHED + "'";
        String vn = youtube("m5kcOEZRBfw") + "&t=3625s";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(vn);
        assertThat(value("SELECT content->>'otherVideos' " + game)).isEqualTo("[{\"url\": \"" + ARENA_OF_VALOR
                + "\", \"label\": \"Arena of Valor\"}, {\"url\": \"" + TAIWAN + "\", \"label\": \"Garena 傳說對決\"}]");
        assertThat(value("SELECT published_snapshot->'content'->>'sourceUrl' " + game)).isEqualTo(vn);
        assertThat(value("SELECT published_snapshot->'series'->>'sourceUrl' " + game)).isEqualTo(MATCH_NEW);
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("2");
    }

    @Test
    void aGameWithoutALinkGetsTheVideoOfTheGame() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + CLIP + "'";

        assertThat(value("SELECT content->>'sourceUrl' " + game)).isEqualTo(youtube("OwpUYvj4iLw"));
        assertThat(value("SELECT content::text " + game)).doesNotContain("otherVideos");
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("2");
    }

    @Test
    void aGameThatRecordsASecondOfItsVideoKeepsIt() throws SQLException {
        String game = "FROM tournament.game WHERE id='" + MARKED + "'";

        assertThat(value("SELECT content::text " + game)).doesNotContain("sourceUrl");
        assertThat(value("SELECT CAST(version AS text) " + game)).isEqualTo("1");
    }

    @Test
    void theSeriesOfThePublishedPlanChanges() throws SQLException {
        String series = "FROM tournament.competition_plan";

        assertThat(value("SELECT published_snapshot->'series'->'" + MATCH + "'->>'sourceUrl' " + series))
                .isEqualTo(MATCH_NEW);
        assertThat(value("SELECT published_snapshot->'series'->'" + MATCH + "'::text " + series))
                .doesNotContain("otherVideos");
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
