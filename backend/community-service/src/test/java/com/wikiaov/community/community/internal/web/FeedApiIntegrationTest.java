package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading.HeroName;
import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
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

/**
 * The feed (ADR-073): the order of its posts, and the videos, pages and heroes shown beside them. The official channels
 * are the two V047 seeds; creators' channels have tests of their own.
 */
@CommunityApplicationTest
class FeedApiIntegrationTest {
    private static final String[] STAFF = {"tournament:read", "tournament:write", "tournament:publish"};
    private static final UUID GARENA = UUID.fromString("7c1e5d1a-3f0b-4c1e-9a77-0d6f1b2c4a01");
    private static final String GARENA_CHANNEL = "UCIzzawIg4eCPgZggwFzEQbQ";
    private static final UUID TORO = UUID.randomUUID();

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcTemplate jdbc;
    @MockitoBean
    JwtDecoder decoder;
    @MockitoBean
    HeroNames heroNames;

    private ApiCalls api;

    @BeforeEach
    void calls() {
        api = new ApiCalls(mvc, json);
        when(heroNames.heroes()).thenReturn(Optional.of(List.of(new HeroName(TORO, List.of("Toro")))));
    }

    @Test
    void anOfficialPostStaysFirstForADayAndThenTakesItsPlace() throws Exception {
        var page = officialPage();
        var official = postOf(page, "Patch is out");
        var member = write("member-" + UUID.randomUUID(), Map.of("body", "Later talk", "publish", true));
        age(official, Duration.ofHours(20));

        assertThat(order(get(ROOT + "/posts"), official, member)).containsExactly(official, member);

        age(official, Duration.ofHours(30));
        assertThat(order(get(ROOT + "/posts"), official, member)).containsExactly(member, official);
    }

    @Test
    void whatTheReaderFollowsStandsAboveTheRestOfItsDay() throws Exception {
        String reader = "reader-" + UUID.randomUUID();
        var page = publishedPage();
        var ofPage = postOf(page, "Roster news");
        var ofHero = write("fan-" + UUID.randomUUID(), Map.of("body", "Build", "publish", true, "subjects",
                List.of("hero:" + TORO)));
        var newer = write("stranger-" + UUID.randomUUID(), Map.of("body", "Newest", "publish", true));
        age(ofPage, Duration.ofHours(5));
        age(ofHero, Duration.ofHours(6));
        var posts = new String[] {ofPage, ofHero, newer};
        assertThat(order(as(get(ROOT + "/me/feed"), reader), posts)).containsExactly(newer, ofPage, ofHero);

        api.send(as(post(ROOT + "/me/pages/" + page + "/follow"), reader), Map.of("following", true), 200);
        api.send(as(post(ROOT + "/me/follows/heroes/" + TORO), reader), Map.of("following", true), 200);

        assertThat(order(as(get(ROOT + "/me/feed"), reader), posts)).containsExactly(ofPage, ofHero, newer);
        assertThat(order(get(ROOT + "/posts"), posts)).containsExactly(newer, ofPage, ofHero);
        age(ofPage, Duration.ofHours(30));
        assertThat(order(as(get(ROOT + "/me/feed"), reader), posts)).containsExactly(ofHero, newer, ofPage);
    }

    @Test
    void aHeroTheWikiPublishesCanBeFollowed() throws Exception {
        String reader = "hero-fan-" + UUID.randomUUID();

        var state = api.send(as(post(ROOT + "/me/follows/heroes/" + TORO), reader), Map.of("following", true), 200);
        var mine = api.send(as(get(ROOT + "/me/follows/entities"), reader), null, 200);

        assertThat(state.path("following").asBoolean()).isTrue();
        assertThat(mine.path("items").get(0).path("kind").asString()).isEqualTo("heroes");
        assertThat(mine.path("items").get(0).path("name").asString()).isEqualTo("Toro");
        api.send(get(ROOT + "/follows/heroes/" + UUID.randomUUID()), null, 404);
    }

    @Test
    void videosComeFromTheLibraryADayApartAndAllOfThemForAHero() throws Exception {
        var newest = libraryVideo("VIDEO", "Toro cân tất | Góc nhìn tuyển thủ #7", Duration.ofHours(1), TORO);
        var sameDay = libraryVideo("VIDEO", "Toro lên đồ", Duration.ofHours(9), TORO);
        var dayBefore = libraryVideo("VIDEO", "Zata | Góc nhìn tuyển thủ #6", Duration.ofHours(26), null);
        var vertical = libraryVideo("SHORT", "Toro hoá điên", Duration.ofHours(2), TORO);
        String page = officialPage();
        // An editor's work on the library drops the lists kept of it.
        api.send(as(post(ADMIN + "/videos/retag"), "editor", STAFF), null, 200);

        var feed = api.send(get(ROOT + "/feed/videos").param("form", "VIDEO"), null, 200);
        var about = api.send(get(ROOT + "/feed/videos").param("about", "hero:" + TORO), null, 200);

        assertThat(ids(feed)).contains(newest, dayBefore).doesNotContain(sameDay, vertical);
        assertThat(feed.path("items").get(0).path("channel").path("official").asBoolean()).isTrue();
        assertThat(feed.path("items").get(0).path("channel").path("id").asString()).isEqualTo(GARENA_CHANNEL);
        assertThat(ids(about)).containsExactly(newest, vertical, sameDay);
        assertThat(about.path("items").get(0).path("subjects").get(0).asString()).isEqualTo("hero:" + TORO);
        assertThat(about.path("items").get(0).path("channel").path("pageId").asString()).isEqualTo(page);

        var official = api.send(get(ROOT + "/feed/videos").param("form", "VIDEO").param("official", "true"), null, 200);
        var creators = api.send(get(ROOT + "/feed/videos").param("official", "false"), null, 200);
        assertThat(ids(official)).contains(newest, dayBefore).doesNotContain(sameDay, vertical);
        assertThat(ids(creators)).doesNotContain(newest, dayBefore, sameDay, vertical);

        var second = api.send(get(ROOT + "/feed/videos").param("about", "hero:" + TORO).param("page", "1")
                .param("size", "2"), null, 200);
        assertThat(ids(second)).containsExactly(sameDay);
        assertThat(second.path("totalElements").asInt()).isEqualTo(3);

        assertThat(api.send(get(ROOT + "/feed/videos/" + vertical), null, 200).path("form").asString())
                .isEqualTo("SHORT");
        var next = api.send(get(ROOT + "/feed/videos/" + newest + "/next"), null, 200);
        assertThat(ids(next)).startsWith(dayBefore, sameDay).doesNotContain(newest, vertical);
    }

    @Test
    void theOfficialVideosAreListedByRegionWithEveryVideoOfADay() throws Exception {
        var newest = libraryVideo("VIDEO", "Patch 1.60", Duration.ofHours(75), null);
        var sameDay = libraryVideo("VIDEO", "Trailer", Duration.ofHours(76), null);
        officialPage();
        api.send(as(post(ADMIN + "/videos/retag"), "editor", STAFF), null, 200);

        var home = api.send(official("VN"), null, 200);
        assertThat(ids(home)).contains(newest, sameDay);
        assertThat(home.path("items").get(0).path("channel").path("region").asString()).isEqualTo("VN");
        assertThat(ids(api.send(official("TH"), null, 200))).isEmpty();
        assertThat(ids(api.send(official("GLOBAL"), null, 200))).doesNotContain(newest, sameDay);
        assertThat(ids(api.send(official("VN").param("channel", GARENA_CHANNEL), null, 200))).contains(newest);
        assertThat(ids(api.send(official("VN").param("channel", "UC" + "x".repeat(22)), null, 200))).isEmpty();
        api.send(official("Vietnam"), null, 400);

        var channels = api.send(get(ROOT + "/feed/official/channels"), null, 200).path("items");
        var listed = new ArrayList<String>();
        channels.forEach(row -> listed.add(row.path("channel").path("id").asString()));
        assertThat(listed).contains(GARENA_CHANNEL);
        var latest = channels.get(listed.indexOf(GARENA_CHANNEL)).path("newest");
        assertThat(latest.path("form").asString()).isEqualTo("VIDEO");
        assertThat(latest.path("channel").path("id").asString()).isEqualTo(GARENA_CHANNEL);
    }

    @Test
    void aBroadcastAPageAnnouncedIsAmongTheLiveOnes() throws Exception {
        String page = publishedPage();
        String elsewhere = publishedPage();
        announce(page, "https://www.youtube.com/live/AbCdEfGhI-1?feature=share", "Semi-final");
        announce(elsewhere, "https://example.com/live", "Show match");

        var live = api.send(get(ROOT + "/feed/live"), null, 200).path("live");

        var found = new HashMap<String, JsonNode>();
        live.forEach(video -> found.put(video.path("channel").path("pageId").asString(), video));
        assertThat(found.get(page).path("id").asString()).isEqualTo("AbCdEfGhI-1");
        assertThat(found.get(page).path("title").asString()).isEqualTo("Semi-final");
        assertThat(found.get(elsewhere).path("id").isNull()).isTrue();
        assertThat(api.send(get(ROOT + "/feed/videos/AbCdEfGhI-1"), null, 200).path("broadcast").asString())
                .isEqualTo("LIVE");
    }

    @Test
    void aSubjectWithoutVideosAndBadQueriesAreAnsweredPlainly() throws Exception {
        assertThat(api.send(get(ROOT + "/feed/videos").param("about", "team:" + UUID.randomUUID()), null, 200)
                .path("totalElements").asInt()).isZero();
        api.send(get(ROOT + "/feed/videos").param("about", "nobody"), null, 400);
        api.send(get(ROOT + "/feed/videos").param("size", "49"), null, 400);
        api.send(get(ROOT + "/feed/videos/aaaaaaaaaaa"), null, 404);
    }

    @Test
    void thePagesThatPostedLatelyAreListedWithTheOfficialOneFirst() throws Exception {
        String official = officialPage();
        String team = publishedPage();
        age(postOf(official, "Morning"), Duration.ofHours(8));
        postOf(team, "Just now");

        var items = api.send(get(ROOT + "/feed/pages"), null, 200).path("items");

        var order = new ArrayList<String>();
        items.forEach(item -> order.add(item.path("id").asString()));
        assertThat(order.indexOf(official)).isZero();
        assertThat(order).contains(team);
        assertThat(items.get(0).path("official").asBoolean()).isTrue();
        assertThat(items.get(0).path("latestAt").asString()).isNotBlank();
        assertThat(items.get(0).path("region").asString()).isEqualTo("VN");
    }

    @Test
    void onlyThePagesWithAYouTubeLinkAreListedForTheirChannels() throws Exception {
        String channel = publishedPage("https://www.YouTube.com/@garena");
        String elsewhere = publishedPage("https://facebook.com/youtube.com/");
        String none = publishedPage();

        var every = ids(api.send(pages(), null, 200));
        var linked = ids(api.send(pages().param("channel", "true"), null, 200));

        assertThat(every).contains(channel, elsewhere, none);
        assertThat(linked).contains(channel).doesNotContain(elsewhere, none);
    }

    @Test
    void picksAskForAKindAndARegionOfTheirOwn() throws Exception {
        var picks = api.send(get(ROOT + "/feed/picks").param("kind", "PLAYER").param("region", "TH"), null, 200);

        // No creator or player of the test data has a channel.
        assertThat(ids(picks)).isEmpty();
        api.send(get(ROOT + "/feed/picks").param("region", "Thailand"), null, 400);
        api.send(get(ROOT + "/feed/picks").param("kind", "HERO"), null, 400);
        api.send(get(ROOT + "/feed/picks").param("size", "49"), null, 400);
    }

    private static MockHttpServletRequestBuilder pages() {
        return get(ROOT + "/pages").param("kind", "ORGANIZATION").param("size", "100");
    }

    /** The order {@code posts} come in, among whatever else the feed holds. */
    private List<String> order(MockHttpServletRequestBuilder feed,
            String... posts) throws Exception {
        var answer = api.send(feed.param("size", "100"), null, 200);
        var wanted = List.of(posts);
        var order = new ArrayList<String>();
        answer.path("items").forEach(item -> order.add(item.path("post").path("id").asString()));
        order.retainAll(wanted);
        return order;
    }

    private String write(String writer, Map<String, Object> body) throws Exception {
        return api.send(as(post(ROOT + "/me/posts"), writer), body, 200).path("id").asString();
    }

    /** A post the page wrote, through an owner of its own. */
    private String postOf(String page, String body) throws Exception {
        String owner = "owner-" + UUID.randomUUID();
        var issued = api.send(as(post(ADMIN + "/pages/" + page + "/handover"), "publisher", STAFF), null, 200);
        api.send(as(post(ROOT + "/me/invitations/accept"), owner), Map.of("token", issued.path("token").asString()),
                200);
        return api.send(as(post(ROOT + "/me/pages/" + page + "/posts"), owner),
                Map.of("body", body, "asPage", true, "publish", true), 200).path("id").asString();
    }

    private void age(String post, Duration old) {
        jdbc.update("UPDATE community.post SET created_at = ? WHERE id = ?", Timestamp.from(Instant.now().minus(old)),
                UUID.fromString(post));
    }

    private MockHttpServletRequestBuilder official(String region) {
        return get(ROOT + "/feed/official/videos").param("form", "VIDEO").param("region", region);
    }

    private void announce(String page, String url, String title) throws Exception {
        api.send(as(put(ADMIN + "/pages/" + page + "/live"), "editor", STAFF), Map.of("url", url, "title", title), 200);
    }

    /** A new page the first official channel stands for from now on. */
    private String officialPage() throws Exception {
        String page = publishedPage();
        jdbc.update("UPDATE community.video_channel SET page_id = ? WHERE id = ?", UUID.fromString(page), GARENA);
        return page;
    }

    private String publishedPage(String... links) throws Exception {
        var page = api.send(as(post(ADMIN + "/pages"), "editor", STAFF), Map.of("kind", "ORGANIZATION", "code",
                "feed-" + UUID.randomUUID(), "content",
                Map.of("name", "Page " + UUID.randomUUID(), "country", "Việt Nam", "links",
                        Stream.of(links).map(url -> Map.of("label", "Channel", "url", url, "official", false)).toList(),
                        "sources", List.of(Map.of("label", "Official", "url", "https://example.com")))),
                200);
        return api.send(as(post(ADMIN + "/pages/" + page.path("id").asString() + "/publish"), "editor", STAFF),
                Map.of("version", page.path("version").asLong()), 200).path("id").asString();
    }

    private String libraryVideo(String form, String title, Duration old, UUID hero) {
        String id = UUID.randomUUID().toString().replace("-", "").substring(0, 11);
        jdbc.update("""
                INSERT INTO community.library_video (id, channel_id, youtube_id, form, title, published_at,
                    duration_seconds, view_count, category, hero_ids, status, facts_checked_at, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, 300, 1000, 'HIGHLIGHT', CAST(? AS jsonb), 'PUBLISHED', now(), now(), now())
                """, UUID.randomUUID(), GARENA, id, form, title, Timestamp.from(Instant.now().minus(old)),
                hero == null ? "[]" : "[\"" + hero + "\"]");
        return id;
    }

    private static List<String> ids(JsonNode list) {
        var ids = new ArrayList<String>();
        list.path("items").forEach(item -> ids.add(item.path("id").asString()));
        return ids;
    }
}
