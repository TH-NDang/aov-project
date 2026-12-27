package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** What Admin reads about the views and likes of posts, by day, post and writer (ADR-093). */
@CommunityApplicationTest
class StaffPostFiguresApiIntegrationTest {
    private static final String[] STAFF = {"tournament:read", "tournament:write", "tournament:publish"};
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final String FIGURES = ADMIN + "/posts/figures";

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
        today = LocalDate.now(VIETNAM);
        jdbc.update("DELETE FROM community.post_view_day");
        jdbc.update("DELETE FROM community.post_like");
    }

    @Test
    void aReadingAndALikeCountForTheDayTheyWereMade() throws Exception {
        String story = write("writer-" + UUID.randomUUID(), "A story");
        assertThat(staff(FIGURES, 7).path("viewsSince").isNull()).isTrue();

        read(story);
        read(story);
        String fan = "fan-" + UUID.randomUUID();
        react(story, fan, "LOVE");
        react(story, "fan-" + UUID.randomUUID(), "LIKE");

        var all = staff(FIGURES, 7);
        assertThat(all.path("views").asInt()).isEqualTo(2);
        assertThat(all.path("likes").asInt()).isEqualTo(2);
        assertThat(all.path("viewsSince").asString()).isEqualTo(today.toString());
        assertThat(all.path("days")).hasSize(7);
        assertThat(all.path("days").get(6).path("day").asString()).isEqualTo(today.toString());
        assertThat(all.path("days").get(6).path("views").asInt()).isEqualTo(2);
        assertThat(all.path("days").get(6).path("likes").asInt()).isEqualTo(2);
        assertThat(all.path("days").get(5).path("views").asInt()).isZero();

        api.send(as(post(ROOT + "/me/posts/" + story + "/like"), fan), Map.of("liked", false), 200);
        assertThat(staff(ADMIN + "/posts/" + story + "/figures", 7).path("likes").asInt()).isEqualTo(1);
    }

    @Test
    void aPeriodStandsBesideTheOneBeforeIt() throws Exception {
        String story = write("writer-" + UUID.randomUUID(), "A story");
        String other = write("writer-" + UUID.randomUUID(), "Another");
        viewed(story, 0, 5);
        viewed(story, 6, 3);
        viewed(story, 7, 4);
        viewed(story, 13, 1);
        viewed(story, 14, 100);
        viewed(other, 1, 10);
        liked(story, 6, 2);
        liked(story, 7, 3);
        liked(story, 14, 9);
        liked(other, 0, 1);

        var one = staff(ADMIN + "/posts/" + story + "/figures", 7);
        assertThat(one.path("views").asInt()).isEqualTo(8);
        assertThat(one.path("viewsBefore").asInt()).isEqualTo(5);
        assertThat(one.path("likes").asInt()).isEqualTo(2);
        assertThat(one.path("likesBefore").asInt()).isEqualTo(3);
        assertThat(one.path("days").get(0).path("likes").asInt()).isEqualTo(2);
        assertThat(one.path("viewsSince").asString()).isEqualTo(today.minusDays(14).toString());
        assertThat(staff(FIGURES, 7).path("views").asInt()).isEqualTo(18);
        assertThat(staff(FIGURES, 30).path("views").asInt()).isEqualTo(123);
        assertThat(staff(FIGURES, 30).path("likes").asInt()).isEqualTo(15);
    }

    @Test
    void theDeskRanksItsPostsByTheirViewsOrLikesOfThePeriod() throws Exception {
        String mark = UUID.randomUUID().toString();
        String busy = "busy-" + mark;
        String first = write(busy, mark + " First");
        String second = write(busy, mark + " Second");
        String old = write("quiet-" + mark, mark + " Old");
        String unread = write("quiet-" + mark, mark + " Unread");
        viewed(first, 0, 2);
        viewed(second, 1, 6);
        viewed(second, 2, 1);
        viewed(old, 3, 4);
        viewed(old, 20, 50);
        liked(first, 1, 3);
        liked(old, 1, 1);
        liked(old, 25, 4);

        assertThat(desk(mark, "VIEWS", 7)).containsExactly(second + " 7", old + " 4", first + " 2", unread + " 0");
        assertThat(desk(mark, "VIEWS", 30)).containsExactly(old + " 54", second + " 7", first + " 2", unread + " 0");
        assertThat(desk(mark, "LIKES", 7)).containsExactly(first + " 3", old + " 1", unread + " 0", second + " 0");
        assertThat(desk(mark, "LIKES", 30)).startsWith(old + " 5", first + " 3");
        assertThat(desk(mark, null, 7)).containsExactly(unread + " null", old + " null", second + " null",
                first + " null");

        var readers = writers("VIEWS");
        assertThat(readers).hasSize(2);
        assertThat(readers.get(0).path("page").isNull()).isTrue();
        assertThat(readers.get(0).path("name").asString()).isNotBlank();
        assertThat(readers.get(0).path("memberId").isNull()).isFalse();
        assertThat(readers.get(0).path("posts").asInt()).isEqualTo(2);
        assertThat(readers.get(0).path("amount").asInt()).isEqualTo(9);
        assertThat(readers.get(1).path("amount").asInt()).isEqualTo(4);
        var fans = writers("LIKES");
        assertThat(fans).hasSize(2);
        assertThat(fans.get(0).path("posts").asInt()).isEqualTo(1);
        assertThat(fans.get(0).path("amount").asInt()).isEqualTo(3);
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
        viewed(news, 0, 8);
        viewed(write(owner, "As myself"), 0, 3);

        var writers = writers("VIEWS");
        assertThat(writers).hasSize(2);
        assertThat(writers.get(0).path("name").asString()).isEqualTo("Read a lot");
        assertThat(writers.get(0).path("page").path("id").asString()).isEqualTo(page.path("id").asString());
        assertThat(writers.get(0).path("memberId").isNull()).isTrue();
        assertThat(writers.get(1).path("page").isNull()).isTrue();
        assertThat(writers.get(1).path("amount").asInt()).isEqualTo(3);
    }

    @Test
    void aHiddenPostKeepsItsPlaceAndADraftHasNone() throws Exception {
        String mark = UUID.randomUUID().toString();
        String hidden = write("writer-" + mark, mark + " Hidden");
        String draft = write("other-" + mark, mark + " Taken back");
        viewed(hidden, 0, 1);
        viewed(draft, 0, 3);
        liked(draft, 0, 2);
        api.send(as(post(ADMIN + "/posts/" + hidden + "/visibility"), "desk", STAFF), Map.of("hidden", true), 200);
        jdbc.update("UPDATE community.post SET status = 'DRAFT' WHERE id = ?", UUID.fromString(draft));

        assertThat(desk(mark, "VIEWS", 7)).containsExactly(hidden + " 1");
        assertThat(writers("VIEWS")).hasSize(1);
        assertThat(writers("LIKES")).isEmpty();
        api.send(as(get(ADMIN + "/posts/" + draft + "/figures"), "desk", STAFF), null, 404);
    }

    @Test
    void onlyStaffReadThemAndForNinetyDaysAtMost() throws Exception {
        api.send(as(get(FIGURES), "reader"), null, 403);
        api.send(as(get(ADMIN + "/posts/writers"), "reader"), null, 403);
        api.send(as(get(FIGURES).param("days", "91"), "desk", STAFF), null, 400);
        api.send(as(get(FIGURES).param("days", "0"), "desk", STAFF), null, 400);
        api.send(as(get(ADMIN + "/posts").param("by", "SHARES"), "desk", STAFF), null, 400);
    }

    private JsonNode staff(String path, int days) throws Exception {
        return api.send(as(get(path).param("days", String.valueOf(days)), "desk", STAFF), null, 200);
    }

    private JsonNode writers(String by) throws Exception {
        return api.send(as(get(ADMIN + "/posts/writers").param("by", by), "desk", STAFF), null, 200);
    }

    /** The posts that hold the mark, in the order of the desk, each with the amount it is ranked by. */
    private List<String> desk(String mark, @Nullable String by, int days) throws Exception {
        var request = get(ADMIN + "/posts").param("q", mark).param("days", String.valueOf(days));
        if (by != null) {
            request.param("by", by);
        }
        var ranked = new ArrayList<String>();
        api.send(as(request, "desk", STAFF), null, 200).path("items").forEach(item -> ranked
                .add(item.path("post").path("id").asString() + " " + item.path("amount").asString("null")));
        return ranked;
    }

    private void read(String story) throws Exception {
        api.send(as(post(ROOT + "/me/posts/" + story + "/views"), "reader-" + UUID.randomUUID()), null, 200);
    }

    private void react(String story, String reader, String reaction) throws Exception {
        api.send(as(post(ROOT + "/me/posts/" + story + "/like"), reader), Map.of("liked", true, "reaction", reaction),
                200);
    }

    /** Likes given at noon of that day. */
    private void liked(String story, int daysAgo, int likes) {
        var at = Timestamp.from(today.minusDays(daysAgo).atTime(12, 0).atZone(VIETNAM).toInstant());
        for (int given = 0; given < likes; given++) {
            jdbc.update("INSERT INTO community.post_like (id, post_id, actor, created_at) VALUES (?, ?, ?, ?)",
                    UUID.randomUUID(), UUID.fromString(story), "fan-" + UUID.randomUUID(), at);
        }
    }

    private void viewed(String story, int daysAgo, int views) {
        jdbc.update("INSERT INTO community.post_view_day (post_id, day, views) VALUES (?, ?, ?)",
                UUID.fromString(story), today.minusDays(daysAgo), views);
    }

    private String write(String author, String body) throws Exception {
        return api.send(as(post(ROOT + "/me/posts"), author), Map.of("body", body, "publish", true), 200).path("id")
                .asString();
    }
}
