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
import java.util.HashMap;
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

/** What members gather on their pages (ADR-107). */
@CommunityApplicationTest
class CollectionApiIntegrationTest {
    private static final String MINE = ROOT + "/me/collections";
    private static final String CLIP = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    private static final String PICTURE = "https://pictures.example/first.jpg";
    private static final String[] STAFF = {"tournament:read", "tournament:write", "tournament:publish"};

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcTemplate jdbc;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;
    private String owner;
    private String other;

    @BeforeEach
    void calls() {
        api = new ApiCalls(mvc, json);
        owner = "owner-" + UUID.randomUUID();
        other = "other-" + UUID.randomUUID();
    }

    @Test
    void aCollectionHoldsPostsVideosAndPicturesInTheirOrder() throws Exception {
        String collection = create("Toro đường Tà thần", true);
        String words = write(owner, "How I play the lane", null, true);
        String clip = write(owner, "Watch this", "https://youtu.be/aaaaaaaaaaa", true);

        add(collection, Map.of("postId", words), 200);
        add(collection, Map.of("postId", clip), 200);
        add(collection, Map.of("kind", "VIDEO", "url", CLIP, "caption", " The best fight "), 200);
        add(collection, Map.of("kind", "IMAGE", "url", PICTURE), 200);

        var items = api.send(get(ROOT + "/collections/" + collection + "/items"), null, 200);
        assertThat(items.path("totalElements").asInt()).isEqualTo(4);
        assertThat(values(items, "kind")).containsExactly("POST", "VIDEO", "VIDEO", "IMAGE");
        assertThat(items.path("items").get(0).path("post").path("post").path("id").asString()).isEqualTo(words);
        assertThat(items.path("items").get(2).path("post").isNull()).isTrue();
        assertThat(items.path("items").get(2).path("url").asString()).isEqualTo(CLIP);
        assertThat(items.path("items").get(2).path("caption").asString()).isEqualTo("The best fight");

        var videos = api.send(get(ROOT + "/collections/" + collection + "/items").param("kind", "videos")
                .param("page", "1").param("size", "1"), null, 200);
        assertThat(videos.path("totalElements").asInt()).isEqualTo(2);
        assertThat(values(videos, "url")).containsExactly(CLIP);
        api.send(get(ROOT + "/collections/" + collection + "/items").param("kind", "songs"), null, 404);

        var view = api.send(get(ROOT + "/collections/" + collection), null, 200);
        assertThat(view.path("title").asString()).isEqualTo("Toro đường Tà thần");
        assertThat(view.path("own").asBoolean()).isFalse();
        assertThat(view.path("owner").path("name").asString()).isEqualTo(owner);
        assertThat(view.path("counts").path("posts").asInt()).isEqualTo(1);
        assertThat(view.path("counts").path("videos").asInt()).isEqualTo(2);
        assertThat(view.path("counts").path("images").asInt()).isEqualTo(1);
        assertThat(view.path("cover")).hasSize(4);
        assertThat(view.path("cover").get(0).path("words").asString()).isEqualTo("How I play the lane");
        assertThat(view.path("cover").get(3).path("imageUrl").asString()).isEqualTo(PICTURE);
    }

    @Test
    void whatIsAlreadyThereIsNotPutInTwice() throws Exception {
        String collection = create("Clips", true);
        String first = add(collection, Map.of("kind", "VIDEO", "url", CLIP), 200).path("id").asString();
        String story = write(owner, "A story", null, true);
        String held = add(collection, Map.of("postId", story), 200).path("id").asString();

        assertThat(add(collection, Map.of("kind", "VIDEO", "url", CLIP), 200).path("id").asString()).isEqualTo(first);
        assertThat(add(collection, Map.of("postId", story), 200).path("id").asString()).isEqualTo(held);
        assertThat(mine(collection)).containsExactly(first, held);
    }

    @Test
    void theOwnerMovesDescribesAndTakesOutItems() throws Exception {
        String collection = create("Clips", true);
        String story = write(owner, "A story", null, true);
        String first = add(collection, Map.of("kind", "VIDEO", "url", CLIP), 200).path("id").asString();
        String second = add(collection, Map.of("kind", "IMAGE", "url", PICTURE), 200).path("id").asString();
        String third = add(collection, Map.of("postId", story), 200).path("id").asString();
        String items = MINE + "/" + collection + "/items/";

        api.send(as(post(items + third + "/move"), owner), Map.of("before", first), 200);
        assertThat(mine(collection)).containsExactly(third, first, second);
        api.send(as(post(items + third + "/move"), owner), Map.of(), 200);
        assertThat(mine(collection)).containsExactly(first, second, third);
        api.send(as(post(items + first + "/move"), owner), Map.of("before", UUID.randomUUID()), 404);

        var described = api.send(as(put(items + second), owner), Map.of("caption", "The draft"), 200);
        assertThat(described.path("caption").asString()).isEqualTo("The draft");
        api.send(as(put(items + third), owner), Map.of("caption", "Mine"), 422);

        api.send(as(post(items + first + "/remove"), owner), null, 200);
        api.send(as(post(items + first + "/remove"), owner), null, 200);
        api.send(as(post(MINE + "/" + collection + "/posts/" + story + "/remove"), owner), null, 200);
        assertThat(mine(collection)).containsExactly(second);
        api.send(get(ROOT + "/posts/" + story), null, 200);
    }

    @Test
    void onlyTheOwnerSeesAPrivateOneAndTheirDrafts() throws Exception {
        String secret = create("For me", false);
        String open = create("For all", true);
        String draft = write(owner, "Not yet", null, false);
        add(open, Map.of("postId", draft), 200);
        String member = memberOf(owner);

        api.send(get(ROOT + "/collections/" + secret), null, 404);
        api.send(as(get(MINE + "/" + secret), other), null, 404);
        api.send(as(get(MINE + "/" + secret + "/items"), other), null, 404);
        assertThat(api.send(as(get(MINE + "/" + secret), owner), null, 200).path("own").asBoolean()).isTrue();

        String shelf = ROOT + "/members/" + member + "/collections";
        assertThat(api.send(get(shelf), null, 200).path("items")).as("nothing in it is on show yet").isEmpty();
        assertThat(api.send(get(ROOT + "/collections/" + open + "/items"), null, 200).path("items")).isEmpty();
        add(open, Map.of("kind", "VIDEO", "url", CLIP), 200);
        var shown = api.send(get(shelf), null, 200);
        assertThat(values(shown, "id")).containsExactly(open);
        assertThat(shown.path("items").get(0).path("counts").path("posts").asInt()).isZero();
        assertThat(shown.path("items").get(0).path("counts").path("videos").asInt()).isEqualTo(1);
        assertThat(api.send(get(ROOT + "/members/" + member), null, 200).path("collections").asInt()).isEqualTo(1);

        var own = api.send(as(get(ROOT + "/me/members/" + member + "/collections"), owner), null, 200);
        assertThat(values(own, "id")).containsExactly(open, secret);
        assertThat(mine(open)).hasSize(2);

        api.send(as(put(ROOT + "/me/member"), owner), Map.of("hidden", true), 200);
        api.send(get(ROOT + "/collections/" + open), null, 404);
        api.send(get(shelf), null, 404);
        api.send(as(get(ROOT + "/me/members/" + member + "/collections"), other), null, 404);
        api.send(as(get(MINE + "/" + open), owner), null, 200);
        var hidden = api.send(as(get(ROOT + "/me/members/" + member + "/collections"), owner), null, 200);
        assertThat(values(hidden, "id")).as("their own list stays with them").containsExactly(open, secret);
    }

    @Test
    void nobodyElseChangesACollectionOrPutsInPostsOfOthers() throws Exception {
        String collection = create("Mine", true);
        String story = write(other, "Somebody else's", null, true);

        add(collection, Map.of("postId", story), 403);
        add(collection, Map.of("postId", UUID.randomUUID()), 404);
        add(collection, Map.of("kind", "POST", "url", CLIP), 422);
        add(collection, Map.of("kind", "VIDEO", "url", "ftp://files.example/clip"), 422);
        add(collection, Map.of(), 422);

        var change = Map.of("version", 0, "title", "Theirs", "open", true);
        api.send(as(put(MINE + "/" + collection), other), change, 404);
        api.send(as(post(MINE + "/" + collection + "/remove"), other), null, 404);
        api.send(as(post(MINE + "/" + collection + "/items"), other), Map.of("postId", story), 404);
        api.send(post(MINE), Map.of("title", "Nobody's", "open", true), 401);
        api.send(as(post(MINE), owner), Map.of("title", " ", "open", true), 400);
    }

    @Test
    void aChangeNeedsTheVersionItWasReadAt() throws Exception {
        String collection = create("Before", true);
        var body = new HashMap<String, @Nullable Object>(Map.of("version", 0, "title", "After", "open", false));
        body.put("description", " Every fight of the season ");

        var changed = api.send(as(put(MINE + "/" + collection), owner), body, 200);
        assertThat(changed.path("title").asString()).isEqualTo("After");
        assertThat(changed.path("description").asString()).isEqualTo("Every fight of the season");
        assertThat(changed.path("status").asString()).isEqualTo("PRIVATE");
        api.send(as(put(MINE + "/" + collection), owner), body, 409);
    }

    @Test
    void thePickerMarksTheCollectionsThatHoldAPost() throws Exception {
        String first = create("First", true);
        String second = create("Second", false);
        String story = write(owner, "A story", null, true);
        add(first, Map.of("postId", story), 200);

        var choices = api.send(as(get(MINE).param("post", story), owner), null, 200);
        assertThat(values(choices, "id")).containsExactly(first, second);
        assertThat(values(choices, "holds")).containsExactly("true", "false");
        assertThat(values(choices, "items")).containsExactly("1", "0");
        assertThat(api.send(as(get(MINE), other), null, 200).path("items")).isEmpty();
    }

    @Test
    void aFullCollectionAndAFullAccountTakeNoMore() throws Exception {
        String collection = create("Full", true);
        jdbc.update("""
                INSERT INTO community.collection_item (id, collection_id, kind, url, position, added_at)
                SELECT gen_random_uuid(), ?, 'VIDEO', 'https://clips.example/' || n, n, now()
                FROM generate_series(1, 200) n
                """, UUID.fromString(collection));
        assertThat(add(collection, Map.of("kind", "VIDEO", "url", CLIP), 409).path("code").asString())
                .isEqualTo("COLLECTION_FULL");

        for (int next = 2; next <= 50; next++) {
            create("Number " + next, true);
        }
        assertThat(api.send(as(post(MINE), owner), Map.of("title", "One too many", "open", true), 409).path("code")
                .asString()).isEqualTo("COLLECTION_FULL");
    }

    @Test
    void administratorsTakeDownAReportedOne() throws Exception {
        String collection = create("Bad pictures", true);
        String reason = "Not fit to see " + UUID.randomUUID();
        api.send(as(post(MINE + "/" + collection + "/reports"), other), Map.of("reason", reason), 200);

        JsonNode report = null;
        for (var waiting : api.send(as(get(ROOT + "/admin/community-reports").param("size", "100"), "staff", STAFF),
                null, 200).path("items")) {
            if (waiting.path("reason").asString().equals(reason)) {
                report = waiting;
            }
        }
        assertThat(report).isNotNull();
        assertThat(report.path("collectionId").asString()).isEqualTo(collection);
        assertThat(report.path("authorName").asString()).isEqualTo(owner);
        assertThat(report.path("reportedContent").asString()).isEqualTo("Bad pictures");

        api.send(as(post(ROOT + "/admin/community-reports/" + report.path("id").asString() + "/resolve"), "staff",
                STAFF), Map.of("resolution", "Taken down", "hide", true), 200);
        api.send(get(ROOT + "/collections/" + collection), null, 404);

        var own = api.send(as(get(MINE + "/" + collection), owner), null, 200);
        assertThat(own.path("status").asString()).isEqualTo("HIDDEN");
        var shownAgain = api.send(as(put(MINE + "/" + collection), owner),
                Map.of("version", own.path("version").asLong(), "title", "Good pictures", "open", true), 200);
        assertThat(shownAgain.path("status").asString()).isEqualTo("HIDDEN");

        api.send(as(post(MINE + "/" + collection + "/remove"), owner), null, 200);
        api.send(as(get(MINE + "/" + collection), owner), null, 404);
    }

    private String create(String title, boolean open) throws Exception {
        return api.send(as(post(MINE), owner), Map.of("title", title, "open", open), 200).path("id").asString();
    }

    private JsonNode add(String collection, Map<String, Object> body, int status) throws Exception {
        return api.send(as(post(MINE + "/" + collection + "/items"), owner), body, status);
    }

    private List<String> mine(String collection) throws Exception {
        return values(api.send(as(get(MINE + "/" + collection + "/items"), owner), null, 200), "id");
    }

    private String write(String author, String words, @Nullable String video, boolean publish) throws Exception {
        var body = new HashMap<String, Object>(Map.of("body", words, "publish", publish));
        if (video != null) {
            body.put("kind", "VIDEO");
            body.put("videoUrl", video);
        }
        return api.send(as(post(ROOT + "/me/posts"), author), body, 200).path("id").asString();
    }

    private String memberOf(String account) throws Exception {
        return api.send(as(get(ROOT + "/me/member"), account), null, 200).path("id").asString();
    }

    private static List<String> values(JsonNode slice, String name) {
        var values = new ArrayList<String>();
        slice.path("items").forEach(item -> values.add(item.path(name).asString()));
        return values;
    }
}
