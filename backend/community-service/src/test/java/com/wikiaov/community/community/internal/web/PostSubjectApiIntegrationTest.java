package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** What posts are about, read back by subject, and Admin's desk for posts (ADR-058). */
@CommunityApplicationTest
class PostSubjectApiIntegrationTest {
    private static final String[] STAFF = {"tournament:read", "tournament:write", "tournament:publish"};
    private static final List<Map<String, String>> SOURCES = List.of(Map.of("label", "Official", "url",
            "https://example.com"));

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcTemplate jdbc;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;

    @BeforeEach
    void calls() {
        api = new ApiCalls(mvc, json);
    }

    @Test
    void aPostIsFoundByEverySubjectItNamesInTheWritersOrder() throws Exception {
        String hero = "hero:" + UUID.randomUUID();
        String team = "team:" + registryTeam();

        var written = write("writer-" + UUID.randomUUID(), Map.of("body", "Draft notes", "publish", true, "subjects",
                List.of(hero, team)));

        assertThat(texts(written.path("subjects"))).containsExactly(hero, team);
        assertThat(found(team)).containsExactly(written.path("id").asString());
        assertThat(found(hero)).containsExactly(written.path("id").asString());
        assertThat(found("hero:" + UUID.randomUUID())).isEmpty();
    }

    @Test
    void whatOthersWroteAboutATeamLeavesOutThePostsOfItsOwnPage() throws Exception {
        String owner = "team-owner-" + UUID.randomUUID();
        var page = publishedPage("TEAM");
        handOver(page.path("id").asString(), owner);
        String team = "team:" + page.path("entityId").asString();

        api.send(as(post(ROOT + "/me/pages/" + page.path("id").asString() + "/posts"), owner),
                Map.of("body", "Roster news", "asPage", true, "publish", true, "subjects", List.of(team)), 200);
        var fan = write("fan-" + UUID.randomUUID(), Map.of("body", "What a roster", "publish", true, "subjects",
                List.of(team)));

        assertThat(found(team)).containsExactly(fan.path("id").asString());
    }

    @Test
    void aSubjectOfTheRegistryOrAPageMustBeOnShowWhenFirstNamed() throws Exception {
        String writer = "careful-" + UUID.randomUUID();
        var draftPage = api.send(as(post(ADMIN + "/pages"), "editor", STAFF), Map.of("kind", "ORGANIZATION", "code",
                "hidden-" + UUID.randomUUID(), "content", Map.of("name", "Not yet", "sources", SOURCES)), 200);

        for (var subject : List.of("team:" + UUID.randomUUID(), "organization:" + draftPage.path("id").asString(),
                "person:" + publishedPage("ORGANIZATION").path("id").asString())) {
            api.send(as(post(ROOT + "/me/posts"), writer),
                    Map.of("body", "About it", "publish", true, "subjects", List.of(subject)), 422);
        }
    }

    @Test
    void aPostNamesAtMostEightSubjectsOfKnownKinds() throws Exception {
        String writer = "many-" + UUID.randomUUID();
        var nine = new ArrayList<String>();
        for (int count = 0; count < 9; count++) {
            nine.add("hero:" + UUID.randomUUID());
        }

        api.send(as(post(ROOT + "/me/posts"), writer), Map.of("body", "Nine", "publish", true, "subjects", nine), 422);
        api.send(as(post(ROOT + "/me/posts"), writer),
                Map.of("body", "Planet", "publish", true, "subjects", List.of("planet:" + UUID.randomUUID())), 422);
    }

    @Test
    void savingWithoutSubjectsKeepsThemAndAnEmptyListClearsThem() throws Exception {
        String writer = "editing-" + UUID.randomUUID();
        String hero = "hero:" + UUID.randomUUID();
        var written = write(writer, Map.of("body", "First", "publish", true, "subjects", List.of(hero)));

        var kept = api.send(as(put(ROOT + "/me/posts/" + written.path("id").asString()), writer),
                Map.of("version", written.path("version").asLong(), "body", "Second", "publish", true), 200);
        var cleared = api.send(as(put(ROOT + "/me/posts/" + written.path("id").asString()), writer),
                Map.of("version", kept.path("version").asLong(), "body", "Third", "publish", true, "subjects",
                        List.of()),
                200);

        assertThat(texts(kept.path("subjects"))).containsExactly(hero);
        assertThat(cleared.path("subjects").size()).isZero();
    }

    @Test
    void aSignedInReaderFindsThePostsAboutASubjectWithTheirOwnReactions() throws Exception {
        String reader = "reader-" + UUID.randomUUID();
        String hero = "hero:" + UUID.randomUUID();
        var written = write("about-" + UUID.randomUUID(), Map.of("body", "Build", "publish", true, "subjects",
                List.of(hero)));
        api.send(as(post(ROOT + "/me/posts/" + written.path("id").asString() + "/like"), reader),
                Map.of("liked", true), 200);

        var feed = api.send(as(get(ROOT + "/me/feed").param("about", hero), reader), null, 200);

        assertThat(feed.path("totalElements").asInt()).isEqualTo(1);
        assertThat(feed.path("items").get(0).path("post").path("liked").asBoolean()).isTrue();
        api.send(as(get(ROOT + "/me/feed").param("about", hero).param("following", "true"), reader), null, 400);
    }

    @Test
    void aMalformedSubjectToLookForIsABadQueryParameter() throws Exception {
        api.send(get(ROOT + "/posts").param("about", "nobody"), null, 400);
    }

    @Test
    void staffFindPostsThatNameNothingAndSetWhatTheyAreAbout() throws Exception {
        String word = "untagged" + UUID.randomUUID().toString().substring(0, 8);
        String hero = "hero:" + UUID.randomUUID();
        String added = "item:" + UUID.randomUUID();
        var tagged = write("tagger-" + UUID.randomUUID(),
                Map.of("body", word + " with a hero", "publish", true, "subjects", List.of(hero)));
        var bare = write("bare-" + UUID.randomUUID(), Map.of("body", word + " alone", "publish", true));

        var untagged = api.send(as(get(ADMIN + "/posts").param("state", "UNTAGGED").param("q", word), "desk", STAFF),
                null, 200);
        var counts = api.send(as(get(ADMIN + "/posts/counts").param("q", word), "desk", STAFF), null, 200);
        var set = api.send(as(put(ADMIN + "/posts/" + tagged.path("id").asString() + "/subjects"), "desk", STAFF),
                Map.of("subjects", List.of(added, hero)), 200);

        assertThat(untagged.path("items").get(0).path("post").path("id").asString())
                .isEqualTo(bare.path("id").asString());
        assertThat(untagged.path("totalElements").asInt()).isEqualTo(1);
        assertThat(counts.path("all").asInt()).isEqualTo(2);
        assertThat(counts.path("untagged").asInt()).isEqualTo(1);
        assertThat(texts(set.path("post").path("subjects"))).containsExactly(added, hero);
        assertThat(jdbc.queryForList("SELECT origin FROM community.post_subject WHERE post_id = ? ORDER BY position",
                String.class, UUID.fromString(tagged.path("id").asString()))).containsExactly("STAFF", "AUTHOR");
    }

    @Test
    void aPostSettledAsBeingAboutNothingStopsWaitingForASubject() throws Exception {
        String word = "settled" + UUID.randomUUID().toString().substring(0, 8);
        var written = write("chatty-" + UUID.randomUUID(), Map.of("body", word, "publish", true));
        String subjects = ADMIN + "/posts/" + written.path("id").asString() + "/subjects";

        var settled = api.send(as(put(subjects), "desk", STAFF), Map.of("subjects", List.of()), 200);
        int waiting = untagged(word);
        api.send(as(put(subjects), "desk", STAFF), Map.of("subjects", List.of(), "settled", false), 200);

        assertThat(settled.path("post").path("version").asLong()).isEqualTo(written.path("version").asLong());
        assertThat(waiting).isZero();
        assertThat(untagged(word)).isEqualTo(1);
    }

    private int untagged(String word) throws Exception {
        return api.send(as(get(ADMIN + "/posts/counts").param("q", word), "desk", STAFF), null, 200).path("untagged")
                .asInt();
    }

    @Test
    void staffHideAMembersPostAndPutItBack() throws Exception {
        String word = "shown" + UUID.randomUUID().toString().substring(0, 8);
        var written = write("member-" + UUID.randomUUID(), Map.of("body", word, "publish", true));
        String visibility = ADMIN + "/posts/" + written.path("id").asString() + "/visibility";

        var hidden = api.send(as(post(visibility), "desk", STAFF), Map.of("hidden", true), 200);
        var shelf = api.send(as(get(ADMIN + "/posts").param("state", "HIDDEN").param("q", word), "desk", STAFF), null,
                200);
        var whileHidden = api.send(get(ROOT + "/posts").param("q", word), null, 200);
        api.send(as(post(visibility), "desk", STAFF), Map.of("hidden", false), 200);

        assertThat(hidden.path("post").path("status").asString()).isEqualTo("HIDDEN");
        assertThat(shelf.path("totalElements").asInt()).isEqualTo(1);
        assertThat(whileHidden.path("totalElements").asInt()).isZero();
        assertThat(api.send(get(ROOT + "/posts").param("q", word), null, 200).path("totalElements").asInt())
                .isEqualTo(1);
    }

    @Test
    void readersWithoutStaffRightsCannotUseThePostDesk() throws Exception {
        api.send(as(get(ADMIN + "/posts"), "reader"), null, 403);
        var written = write("plain-" + UUID.randomUUID(), Map.of("body", "Mine", "publish", true));
        api.send(as(put(ADMIN + "/posts/" + written.path("id").asString() + "/subjects"), "reader-only",
                "tournament:read"), Map.of("subjects", List.of()), 403);
    }

    private JsonNode write(String writer, Map<String, Object> body) throws Exception {
        return api.send(as(post(ROOT + "/me/posts"), writer), body, 200);
    }

    /** The ids of the published posts about {@code subject}, newest first. */
    private List<String> found(String subject) throws Exception {
        var answer = api.send(get(ROOT + "/posts").param("about", subject).param("size", "100"), null, 200);
        var ids = new ArrayList<String>();
        answer.path("items").forEach(item -> ids.add(item.path("post").path("id").asString()));
        return ids;
    }

    private String registryTeam() throws Exception {
        return api.send(as(post(ADMIN + "/teams"), "editor", STAFF), Map.of("content",
                Map.of("code", "subject-team-" + UUID.randomUUID(), "name", "Subject team")), 200).path("id")
                .asString();
    }

    private JsonNode publishedPage(String kind) throws Exception {
        var content = new HashMap<String, Object>();
        content.put("name", kind + " " + UUID.randomUUID());
        content.put("sources", SOURCES);
        var page = api.send(as(post(ADMIN + "/pages"), "editor", STAFF),
                Map.of("kind", kind, "code", "subject-" + UUID.randomUUID(), "content", content), 200);
        return api.send(as(post(ADMIN + "/pages/" + page.path("id").asString() + "/publish"), "editor", STAFF),
                Map.of("version", page.path("version").asLong()), 200);
    }

    private void handOver(String pageId, String owner) throws Exception {
        var issued = api.send(as(post(ADMIN + "/pages/" + pageId + "/handover"), "publisher", STAFF), null, 200);
        api.send(as(post(ROOT + "/me/invitations/accept"), owner), Map.of("token", issued.path("token").asString()),
                200);
    }

    private static List<String> texts(JsonNode list) {
        var values = new ArrayList<String>();
        list.forEach(value -> values.add(value.asString()));
        return values;
    }
}
