package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.ChannelFacts;
import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Channels readers suggest and the answers of administrators, through the HTTP API (spec 04, ADR-109). */
@CommunityApplicationTest
class ChannelSuggestionApiIntegrationTest {
    private static final String[] CAPABILITIES = {"tournament:read", "tournament:write", "tournament:publish"};
    private static final String SUGGESTIONS = ADMIN + "/channel-suggestions";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @MockitoBean
    JwtDecoder decoder;
    @MockitoBean
    YouTubeSource youtube;

    private ApiCalls api;
    private String suffix;

    @BeforeEach
    void accounts() {
        api = new ApiCalls(mvc, json);
        suffix = UUID.randomUUID().toString().substring(0, 8);
    }

    @Test
    void anApprovedChannelLeadsThePageAtOnce() throws Exception {
        var page = publishedPage("old");
        var sent = suggest(page, "fan", "https://youtube.com/@new." + suffix + "?si=share", 200);

        decide(sent, Map.of("approve", true, "replace", false), 200);

        assertThat(links(page)).containsExactly(channel("new"), channel("old"));
    }

    @Test
    void aReplacedChannelLeavesThePage() throws Exception {
        var page = publishedPage("old");
        var sent = suggest(page, "fan", channel("new"), 200);

        decide(sent, Map.of("approve", true, "replace", true), 200);

        assertThat(links(page)).containsExactly(channel("new"));
    }

    @Test
    void anApprovalLeavesTheRestOfTheDraftUnpublished() throws Exception {
        var page = publishedPage("old");
        var draft = api.send(as(get(ADMIN + "/pages/" + page), "editor", CAPABILITIES), null, 200);
        api.send(as(put(ADMIN + "/pages/" + page),
                "editor", CAPABILITIES),
                Map.of("version", draft.path("version").asLong(), "content", content("Draft name", channel("old"))),
                200);

        decide(suggest(page, "fan", channel("new"), 200), Map.of("approve", true, "replace", true), 200);

        var shown = api.send(get(ROOT + "/pages/" + page), null, 200);
        assertThat(shown.path("content").path("name").asString()).isEqualTo("Person " + suffix);
    }

    @Test
    void everyoneWhoSuggestedTheChannelHearsTheAnswer() throws Exception {
        var page = publishedPage("old");
        var first = suggest(page, "fan", channel("new"), 200);
        suggest(page, "friend", channel("NEW"), 200);

        decide(first, Map.of("approve", false, "resolution", "Not their channel."), 200);

        assertThat(mine("friend").getFirst().path("resolution").asString()).isEqualTo("Not their channel.");
        var inbox = api.send(as(get(ROOT + "/me/notifications"), account("friend")), null, 200);
        assertThat(inbox.path("items").findValuesAsString("kind")).contains("CHANNEL_SUGGESTION_REJECTED");
    }

    @Test
    void aRefusalNeedsWords() throws Exception {
        var sent = suggest(publishedPage("old"), "fan", channel("new"), 200);

        var refused = decide(sent, Map.of("approve", false, "resolution", " "), 422);

        assertThat(refused.path("code").asString()).isEqualTo("PAGE_INVALID_CONTENT");
    }

    @Test
    void anAnswerIsGivenOnce() throws Exception {
        var sent = suggest(publishedPage("old"), "fan", channel("new"), 200);
        decide(sent, Map.of("approve", true, "replace", false), 200);

        var refused = decide(sent, Map.of("approve", false, "resolution", "Changed my mind."), 409);

        assertThat(refused.path("code").asString()).isEqualTo("CHANNEL_SUGGESTION_ANSWERED");
    }

    @Test
    void aChannelThePageShowsIsNotSuggestedAgain() throws Exception {
        var refused = suggest(publishedPage("old"), "fan", channel("OLD") + "/videos", 409);

        assertThat(refused.path("code").asString()).isEqualTo("CHANNEL_SUGGESTION_LISTED");
        assertThat(refused.path("pageCode").asString()).isEqualTo("person-" + suffix);
    }

    @Test
    void anAccountSendsAChannelOnceWhileItWaits() throws Exception {
        var page = publishedPage("old");
        suggest(page, "fan", channel("new"), 200);

        var refused = suggest(page, "fan", channel("new"), 409);

        assertThat(refused.path("code").asString()).isEqualTo("CHANNEL_SUGGESTION_WAITING");
    }

    @Test
    void anAccountWaitsForTenAnswersAtMost() throws Exception {
        var page = publishedPage("old");
        for (int i = 0; i < 10; i++) {
            suggest(page, "fan", channel("new" + i), 200);
        }

        var refused = suggest(page, "fan", channel("one.more"), 429);

        assertThat(refused.path("limit").asInt()).isEqualTo(10);
    }

    @Test
    void aLinkToAVideoIsNoChannel() throws Exception {
        var refused = suggest(publishedPage("old"), "fan", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", 422);

        assertThat(refused.path("code").asString()).isEqualTo("CHANNEL_SUGGESTION_NO_CHANNEL");
    }

    @Test
    void aDraftPageTakesNoSuggestion() throws Exception {
        suggest(draft(channel("old")).path("id").asString(), "fan", channel("new"), 404);
    }

    @Test
    void anApprovedNominationGetsAPublishedPage() throws Exception {
        var sent = nominate("fan", channel("creator"), 200);

        var answered = decide(sent, Map.of("approve", true, "replace", false, "page", newPage()), 200);

        var shown = api.send(get(ROOT + "/pages/" + answered.path("pageId").asString()), null, 200);
        assertThat(shown.path("content").path("personRoles").valueStream().map(JsonNode::asString))
                .containsExactly("CREATOR");
        assertThat(links(answered.path("pageId").asString())).containsExactly(channel("creator"));
    }

    @Test
    void aNominatedPersonWhoseChannelHasAPageIsSentThere() throws Exception {
        publishedPage("old");

        var refused = nominate("fan", channel("old"), 409);

        assertThat(refused.path("pageName").asString()).isEqualTo("Person " + suffix);
    }

    @Test
    void aRefusedNominationTellsTheSenderByTheNameTheyGave() throws Exception {
        var sent = nominate("fan", channel("creator"), 200);

        decide(sent, Map.of("approve", false, "resolution", "Makes videos about another game."), 200);

        var inbox = api.send(as(get(ROOT + "/me/notifications"), account("fan")), null, 200);
        assertThat(inbox.path("items").path(0).path("parameters").path("pageName").asString())
                .isEqualTo("Nominee " + suffix);
    }

    @Test
    void aChannelIsKnownAgainBeforeItIsSentWhicheverWayThePageLinksToIt() throws Exception {
        var id = channelId();
        var page = publishedPageLinking("https://www.youtube.com/channel/" + id);
        youtubeKnows(id, "creator");

        var checked = check("fan", channel("creator"), 200);

        assertThat(checked.path("listedOn").findValuesAsString("pageId")).containsExactly(page);
    }

    @Test
    void aChannelNoPageHasIsShownToWhoSuggestsIt() throws Exception {
        youtubeKnows(channelId(), "creator");

        var checked = check("fan", channel("creator"), 200);

        assertThat(checked.path("channel").path("title").asString()).isEqualTo("Creator");
        assertThat(checked.path("listedOn").size()).isZero();
    }

    @Test
    void aLinkWithoutAChannelAtYouTubeSaysSo() throws Exception {
        when(youtube.dataApi()).thenReturn(true);
        when(youtube.channel(any())).thenReturn(Optional.empty());

        assertThat(check("fan", channel("nobody"), 200).path("exists").asBoolean(true)).isFalse();
    }

    @Test
    void aChannelThatCannotBeLookedUpIsLeftOpen() throws Exception {
        assertThat(check("fan", channel("creator"), 200).path("exists").isNull()).isTrue();
    }

    @Test
    void aChannelAPageLinksToAnotherWayIsNotNominated() throws Exception {
        var id = channelId();
        publishedPageLinking("https://www.youtube.com/channel/" + id);
        youtubeKnows(id, "creator");

        assertThat(nominate("fan", channel("creator"), 409).path("code").asString())
                .isEqualTo("CHANNEL_SUGGESTION_LISTED");
    }

    @Test
    void theReviewerSeesTheChannelAndThePageThatLinksToItAnotherWay() throws Exception {
        var id = channelId();
        var page = publishedPageLinking("https://www.youtube.com/channel/" + id);
        // YouTube could not be asked when it was sent.
        var sent = nominate("fan", channel("creator"), 200);
        youtubeKnows(id, "creator");

        var seen = api.send(as(get(SUGGESTIONS + "/" + sent.path("id").asString() + "/channel"), "admin",
                CAPABILITIES), null, 200);

        assertThat(seen.path("channel").path("title").asString()).isEqualTo("Creator");
        assertThat(seen.path("listedOn").findValuesAsString("pageId")).containsExactly(page);
    }

    @Test
    void onlyPublishersAnswer() throws Exception {
        var sent = suggest(publishedPage("old"), "fan", channel("new"), 200);

        api.send(as(post(SUGGESTIONS + "/" + sent.path("id").asString() + "/decision"), "editor", "tournament:read",
                "tournament:write"), Map.of("approve", true, "replace", false), 403);
    }

    private String channelId() {
        return "UC" + (suffix + UUID.randomUUID()).replace("-", "").substring(0, 22);
    }

    private void youtubeKnows(String id, String handle) {
        when(youtube.dataApi()).thenReturn(true);
        when(youtube.channel(any())).thenReturn(Optional.of(new ChannelFacts(id, "Creator",
                "@" + handle + "." + suffix, null, null, null, 1200L, 30L)));
        when(youtube.feed(id)).thenReturn(Optional.of(new YouTubeSource.Feed("Creator", List.of())));
    }

    private JsonNode check(String account, String url, int status) throws Exception {
        return api.send(as(get(ROOT + "/me/channel-check").param("url", url), account(account)), null, status);
    }

    private String account(String name) {
        return name + "-" + suffix;
    }

    private String channel(String name) {
        return "https://www.youtube.com/@" + name + "." + suffix;
    }

    private JsonNode suggest(String page, String account, String url, int status) throws Exception {
        return api.send(as(post(ROOT + "/me/pages/" + page + "/channel-suggestions"), account(account)),
                Map.of("url", url, "note", "Seen on stream"), status);
    }

    private JsonNode nominate(String account, String url, int status) throws Exception {
        return api.send(as(post(ROOT + "/me/channel-nominations"), account(account)),
                Map.of("name", "Nominee " + suffix, "person", "CREATOR", "country", "VN", "url", url), status);
    }

    private Map<String, String> newPage() {
        return Map.of("name", "Nominee " + suffix, "code", "nominee-" + suffix, "country", "VN");
    }

    private JsonNode decide(JsonNode sent, Map<String, ?> body, int status) throws Exception {
        return api.send(as(post(SUGGESTIONS + "/" + sent.path("id").asString() + "/decision"), "admin", CAPABILITIES),
                new HashMap<>(body), status);
    }

    private List<JsonNode> mine(String account) throws Exception {
        return api.send(as(get(ROOT + "/me/channel-suggestions"), account(account)), null, 200).valueStream()
                .toList();
    }

    private List<String> links(String page) throws Exception {
        return api.send(get(ROOT + "/pages/" + page), null, 200).path("content").path("links")
                .findValuesAsString("url");
    }

    private Map<String, Object> content(String name, String... links) {
        return Map.of("name", name, "personRoles", List.of("CREATOR"), "links",
                Arrays.stream(links).map(link -> Map.of("label", "YouTube", "url", link)).toList(),
                "sources", List.of(Map.of("label", "Official", "url", "https://example.com/" + suffix)));
    }

    private JsonNode draft(String link) throws Exception {
        return api.send(as(post(ADMIN + "/pages"), "editor", CAPABILITIES), Map.of("kind", "PERSON", "code",
                "person-" + suffix, "content", content("Person " + suffix, link)), 200);
    }

    private String publishedPage(String channel) throws Exception {
        return publishedPageLinking(channel(channel));
    }

    private String publishedPageLinking(String link) throws Exception {
        var page = draft(link);
        api.send(as(post(ADMIN + "/pages/" + page.path("id").asString() + "/publish"), "publisher", CAPABILITIES),
                Map.of("version", page.path("version").asLong()), 200);
        return page.path("id").asString();
    }
}
