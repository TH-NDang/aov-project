package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The views of posts and what an account read and watched (ADR-093). */
@CommunityApplicationTest
class HistoryApiIntegrationTest {
    private static final UUID GARENA = UUID.fromString("7c1e5d1a-3f0b-4c1e-9a77-0d6f1b2c4a01");
    private static final String HISTORY = ROOT + "/me/history";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcTemplate jdbc;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;
    private String reader;

    @BeforeEach
    void calls() {
        api = new ApiCalls(mvc, json);
        reader = "reader-" + UUID.randomUUID();
    }

    @Test
    void anAccountCountsOncePerPostADayAndItsReadingIsKept() throws Exception {
        String story = write("writer-" + UUID.randomUUID(), true);
        assertThat(views(story)).isZero();

        assertThat(read(story, reader)).isEqualTo(1);
        assertThat(read(story, reader)).isEqualTo(1);
        assertThat(read(story, "other-" + UUID.randomUUID())).isEqualTo(2);

        assertThat(views(story)).isEqualTo(2);
        var history = api.send(as(get(HISTORY), reader), null, 200);
        assertThat(history.path("totalElements").asInt()).isEqualTo(1);
        assertThat(history.path("items").get(0).path("post").path("post").path("id").asString()).isEqualTo(story);
        assertThat(history.path("items").get(0).path("post").path("post").path("views").asInt()).isEqualTo(2);
        assertThat(history.path("items").get(0).path("video").isNull()).isTrue();
    }

    @Test
    void theWritersOwnReadingNeitherCountsNorIsKept() throws Exception {
        String story = write(reader, true);

        assertThat(read(story, reader)).isZero();

        assertThat(api.send(as(get(HISTORY), reader), null, 200).path("items")).isEmpty();
    }

    @Test
    void guestsCountUpToTheCeilingOfTheirAddress() throws Exception {
        String story = write("writer-" + UUID.randomUUID(), true);

        for (int reading = 1; reading <= 20; reading++) {
            assertThat(viewFrom(story, "198.51.100.7")).isEqualTo(reading);
        }

        assertThat(viewFrom(story, "198.51.100.7")).isEqualTo(20);
        assertThat(viewFrom(story, "198.51.100.8")).isEqualTo(21);
    }

    @Test
    void onlyAPostOnShowIsCountedAndAHiddenOneLeavesTheHistory() throws Exception {
        String draft = write("writer-" + UUID.randomUUID(), false);
        api.send(post(ROOT + "/posts/" + draft + "/views"), null, 404);
        api.send(as(post(ROOT + "/me/posts/" + draft + "/views"), reader), null, 404);

        String story = write("writer-" + UUID.randomUUID(), true);
        read(story, reader);
        jdbc.update("UPDATE community.post SET status = 'HIDDEN' WHERE id = ?", UUID.fromString(story));

        assertThat(api.send(as(get(HISTORY), reader), null, 200).path("items")).isEmpty();
    }

    @Test
    void aVideoKeepsItsPlaceAndStaysWatchedOnceSeenToItsEnd() throws Exception {
        String video = libraryVideo("Toro solo");

        watch(video, 120, false, 200);
        var place = api.send(as(get(HISTORY + "/videos"), reader), null, 200).path("items").get(0);
        assertThat(place.path("id").asString()).isEqualTo(video);
        assertThat(place.path("second").asInt()).isEqualTo(120);
        assertThat(place.path("done").asBoolean()).isFalse();
        assertThat(place.path("leftAt").isNull()).isTrue();

        watch(video, 300, true, 200);
        watch(video, 40, false, 200);
        place = api.send(as(get(HISTORY + "/videos"), reader), null, 200).path("items").get(0);
        assertThat(place.path("second").asInt()).isEqualTo(40);
        assertThat(place.path("done").asBoolean()).isTrue();

        var item = api.send(as(get(HISTORY), reader), null, 200).path("items").get(0);
        assertThat(item.path("post").isNull()).isTrue();
        assertThat(item.path("video").path("title").asString()).isEqualTo("Toro solo");
        assertThat(item.path("video").path("durationSeconds").asInt()).isEqualTo(300);
        assertThat(item.path("video").path("channel").path("official").asBoolean()).isTrue();

        watch("unknownVid1", 60, false, 404);
        api.send(as(put(HISTORY + "/videos/" + video), reader), Map.of("second", -1, "live", false, "done", false),
                400);
    }

    @Test
    void theReaderFiltersTheirHistoryAndTakesThingsOut() throws Exception {
        String first = write("writer-" + UUID.randomUUID(), true);
        String video = libraryVideo("Zata lên đồ");
        String second = write("writer-" + UUID.randomUUID(), true);
        String other = "other-" + UUID.randomUUID();
        read(first, reader);
        watch(video, 90, false, 200);
        read(second, reader);
        read(first, other);

        assertThat(subjects(get(HISTORY))).containsExactly(second, video, first);
        assertThat(subjects(get(HISTORY).param("kind", "posts"))).containsExactly(second, first);
        assertThat(subjects(get(HISTORY).param("kind", "videos"))).containsExactly(video);
        api.send(as(get(HISTORY).param("kind", "songs"), reader), null, 404);

        read(first, reader);
        assertThat(subjects(get(HISTORY))).containsExactly(first, second, video);

        api.send(as(post(HISTORY + "/posts/" + second + "/remove"), reader), null, 200);
        assertThat(subjects(get(HISTORY))).containsExactly(first, video);
        assertThat(views(second)).isEqualTo(1);

        api.send(as(post(HISTORY + "/clear"), reader), null, 200);
        assertThat(subjects(get(HISTORY))).isEmpty();
        assertThat(api.send(as(get(HISTORY), other), null, 200).path("items")).hasSize(1);
        api.send(get(HISTORY), null, 401);
    }

    private int read(String story, String account) throws Exception {
        return api.send(as(post(ROOT + "/me/posts/" + story + "/views"), account), null, 200).path("views").asInt();
    }

    private int viewFrom(String story, String address) throws Exception {
        return api.send(post(ROOT + "/posts/" + story + "/views").with(request -> {
            request.setRemoteAddr(address);
            return request;
        }), null, 200).path("views").asInt();
    }

    private int views(String story) throws Exception {
        return api.send(get(ROOT + "/posts/" + story), null, 200).path("post").path("views").asInt();
    }

    private void watch(String video, int second, boolean done, int status) throws Exception {
        api.send(as(put(HISTORY + "/videos/" + video), reader),
                Map.of("second", second, "live", false, "done", done), status);
    }

    private List<String> subjects(MockHttpServletRequestBuilder request) throws Exception {
        var subjects = new ArrayList<String>();
        api.send(as(request, reader), null, 200).path("items").forEach(item -> subjects.add(subject(item)));
        return subjects;
    }

    private static String subject(JsonNode item) {
        return item.path("post").isNull()
                ? item.path("video").path("id").asString()
                : item.path("post").path("post").path("id").asString();
    }

    private String write(String author, boolean publish) throws Exception {
        return api.send(as(post(ROOT + "/me/posts"), author), Map.of("body", "A story", "publish", publish), 200)
                .path("id").asString();
    }

    private String libraryVideo(String title) {
        String id = UUID.randomUUID().toString().replace("-", "").substring(0, 11);
        jdbc.update("""
                INSERT INTO community.library_video (id, channel_id, youtube_id, form, title, published_at,
                    duration_seconds, view_count, category, hero_ids, status, facts_checked_at, created_at, updated_at)
                VALUES (?, ?, ?, 'VIDEO', ?, now(), 300, 1000, 'HIGHLIGHT', '[]', 'PUBLISHED', now(), now(), now())
                """, UUID.randomUUID(), GARENA, id, title);
        return id;
    }
}
