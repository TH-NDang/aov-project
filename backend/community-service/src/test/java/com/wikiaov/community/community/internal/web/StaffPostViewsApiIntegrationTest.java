package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** What Admin reads about the views of posts, by day, post and writer (ADR-093). */
@CommunityApplicationTest
class StaffPostViewsApiIntegrationTest {
    private static final String[] STAFF = {"tournament:read", "tournament:write", "tournament:publish"};
    private static final String VIEWS = ADMIN + "/posts/views";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcTemplate jdbc;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;
    private LocalDate today;

    @BeforeEach
    void nothingIsCountedYet() {
        api = new ApiCalls(mvc, json);
        today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        jdbc.update("DELETE FROM community.post_view_day");
    }

    @Test
    void aReadingCountsForTheDayItWasMade() throws Exception {
        String story = write("writer-" + UUID.randomUUID(), "A story");
        assertThat(staff(VIEWS, 7).path("since").isNull()).isTrue();

        read(story);
        read(story);

        var all = staff(VIEWS, 7);
        assertThat(all.path("views").asInt()).isEqualTo(2);
        assertThat(all.path("since").asString()).isEqualTo(today.toString());
        assertThat(all.path("days")).hasSize(7);
        assertThat(all.path("days").get(6).path("day").asString()).isEqualTo(today.toString());
        assertThat(all.path("days").get(6).path("views").asInt()).isEqualTo(2);
        assertThat(all.path("days").get(5).path("views").asInt()).isZero();
    }

    @Test
    void aPeriodStandsBesideTheOneBeforeIt() throws Exception {
        String story = write("writer-" + UUID.randomUUID(), "A story");
        String other = write("writer-" + UUID.randomUUID(), "Another");
        counted(story, 0, 5);
        counted(story, 6, 3);
        counted(story, 7, 4);
        counted(story, 13, 1);
        counted(story, 14, 100);
        counted(other, 1, 10);

        var one = staff(ADMIN + "/posts/" + story + "/views", 7);
        assertThat(one.path("views").asInt()).isEqualTo(8);
        assertThat(one.path("before").asInt()).isEqualTo(5);
        assertThat(one.path("since").asString()).isEqualTo(today.minusDays(14).toString());
        assertThat(staff(VIEWS, 7).path("views").asInt()).isEqualTo(18);
        assertThat(staff(VIEWS, 30).path("views").asInt()).isEqualTo(123);
    }

    @Test
    void postsAndTheirWritersAreRankedByTheViewsOfThePeriod() throws Exception {
        String busy = "busy-" + UUID.randomUUID();
        String first = write(busy, "First");
        String second = write(busy, "Second");
        String old = write("quiet-" + UUID.randomUUID(), "Old");
        counted(first, 0, 2);
        counted(second, 1, 6);
        counted(second, 2, 1);
        counted(old, 3, 4);
        counted(old, 20, 50);

        assertThat(posts(7)).containsExactly(second + " 7", old + " 4", first + " 2");
        assertThat(posts(30)).containsExactly(old + " 54", second + " 7", first + " 2");

        var writers = staff(VIEWS + "/writers", 7);
        assertThat(writers).hasSize(2);
        assertThat(writers.get(0).path("page").isNull()).isTrue();
        assertThat(writers.get(0).path("name").asString()).isNotBlank();
        assertThat(writers.get(0).path("memberId").isNull()).isFalse();
        assertThat(writers.get(0).path("posts").asInt()).isEqualTo(2);
        assertThat(writers.get(0).path("views").asInt()).isEqualTo(9);
        assertThat(writers.get(1).path("views").asInt()).isEqualTo(4);
    }

    @Test
    void aPostThatSpeaksForAPageCountsForThePage() throws Exception {
        String owner = "page-owner-" + UUID.randomUUID();
        var page = api.send(as(post(ADMIN + "/pages"), "editor", STAFF),
                Map.of("kind", "ORGANIZATION", "code", "viewed-" + UUID.randomUUID(), "content", Map.of("name",
                        "Read a lot", "sources", List.of(Map.of("label", "Official", "url", "https://example.com")))),
                200);
        String pages = ADMIN + "/pages/" + page.path("id").asString();
        api.send(as(post(pages + "/publish"), "editor", STAFF), Map.of("version", page.path("version").asLong()), 200);
        var issued = api.send(as(post(pages + "/handover"), "publisher", STAFF), null, 200);
        api.send(as(post(ROOT + "/me/invitations/accept"), owner), Map.of("token", issued.path("token").asString()),
                200);
        String news = api.send(as(post(ROOT + "/me/pages/" + page.path("id").asString() + "/posts"), owner),
                Map.of("body", "News", "asPage", true, "publish", true), 200).path("id").asString();
        counted(news, 0, 8);
        counted(write(owner, "As myself"), 0, 3);

        var writers = staff(VIEWS + "/writers", 7);
        assertThat(writers).hasSize(2);
        assertThat(writers.get(0).path("name").asString()).isEqualTo("Read a lot");
        assertThat(writers.get(0).path("page").path("id").asString()).isEqualTo(page.path("id").asString());
        assertThat(writers.get(0).path("memberId").isNull()).isTrue();
        assertThat(writers.get(1).path("page").isNull()).isTrue();
        assertThat(writers.get(1).path("views").asInt()).isEqualTo(3);
    }

    @Test
    void aHiddenPostStaysInTheRankingAndADraftDoesNot() throws Exception {
        String hidden = write("writer-" + UUID.randomUUID(), "Hidden");
        String draft = write("writer-" + UUID.randomUUID(), "Taken back");
        counted(hidden, 0, 1);
        counted(draft, 0, 3);
        api.send(as(post(ADMIN + "/posts/" + hidden + "/visibility"), "desk", STAFF), Map.of("hidden", true), 200);
        jdbc.update("UPDATE community.post SET status = 'DRAFT' WHERE id = ?", UUID.fromString(draft));

        assertThat(posts(7)).containsExactly(hidden + " 1");
        assertThat(staff(VIEWS + "/writers", 7)).hasSize(1);
        api.send(as(get(ADMIN + "/posts/" + draft + "/views"), "desk", STAFF), null, 404);
    }

    @Test
    void onlyStaffReadThemAndForNinetyDaysAtMost() throws Exception {
        api.send(as(get(VIEWS), "reader"), null, 403);
        api.send(as(get(VIEWS + "/posts"), "reader"), null, 403);
        api.send(as(get(VIEWS + "/writers"), "reader"), null, 403);
        api.send(as(get(VIEWS).param("days", "91"), "desk", STAFF), null, 400);
        api.send(as(get(VIEWS).param("days", "0"), "desk", STAFF), null, 400);
    }

    private JsonNode staff(String path, int days) throws Exception {
        return api.send(as(get(path).param("days", String.valueOf(days)), "desk", STAFF), null, 200);
    }

    /** The ranked posts, each with its views of the period. */
    private List<String> posts(int days) throws Exception {
        var ranked = new ArrayList<String>();
        staff(VIEWS + "/posts", days).path("items").forEach(item -> ranked
                .add(item.path("post").path("id").asString() + " " + item.path("views").asInt()));
        return ranked;
    }

    private void read(String story) throws Exception {
        api.send(as(post(ROOT + "/me/posts/" + story + "/views"), "reader-" + UUID.randomUUID()), null, 200);
    }

    private void counted(String story, int daysAgo, int views) {
        jdbc.update("INSERT INTO community.post_view_day (post_id, day, views) VALUES (?, ?, ?)",
                UUID.fromString(story), today.minusDays(daysAgo), views);
    }

    private String write(String author, String body) throws Exception {
        return api.send(as(post(ROOT + "/me/posts"), author), Map.of("body", body, "publish", true), 200).path("id")
                .asString();
    }
}
