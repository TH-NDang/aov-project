package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;

import com.wikiaov.community.community.internal.livechat.application.port.YouTubeChatSource;
import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.tournament.CompetitionVideos;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

/** The chat beside a live broadcast, with the YouTube Data API stubbed (ADR-046). */
@CommunityApplicationTest
class LiveChatApiIntegrationTest {
    private static final String[] MODERATOR = {"tournament:read", "tournament:publish"};
    private static final String LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @MockitoBean
    JwtDecoder decoder;
    @MockitoBean
    CompetitionVideos competitions;
    @MockitoBean
    YouTubeChatSource youtube;

    private ApiCalls api;
    private String video;
    private String viewer;

    @BeforeEach
    void stub() {
        api = new ApiCalls(mvc, json);
        video = videoId();
        viewer = "viewer-" + UUID.randomUUID();
        when(competitions.namesYouTubeVideo(anyString())).thenReturn(false);
        when(competitions.namesYouTubeVideo(video)).thenReturn(true);
    }

    @Test
    void onlyABroadcastTheSiteShowsHasARoom() throws Exception {
        var room = api.send(get(ROOT + "/live-chats/youtube/" + video), null, 200);

        assertThat(room.path("open").asBoolean()).isTrue();
        assertThat(room.path("youtube").asString()).isEqualTo("OFF");
        assertThat(room.path("messages").isEmpty()).isTrue();
        api.send(get(ROOT + "/live-chats/youtube/" + videoId()), null, 404);
        api.send(get(ROOT + "/live-chats/twitch/" + video), null, 404);
        api.send(get(ROOT + "/live-chats/youtube/short"), null, 404);
    }

    @Test
    void aSignedInViewerWritesAndEveryoneReadsIt() throws Exception {
        var written = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "  Đánh   hay quá  "), 200);

        assertThat(written.path("text").asString()).isEqualTo("Đánh hay quá");
        assertThat(written.path("source").asString()).isEqualTo("SITE");
        assertThat(written.path("authorName").asString()).isEqualTo(viewer);
        var room = api.send(get(ROOT + "/live-chats/youtube/" + video), null, 200);
        assertThat(room.path("messages").get(0).path("id").asString()).isEqualTo(written.path("id").asString());
    }

    @Test
    void writingNeedsAnAccountAndSomeText() throws Exception {
        api.send(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), Map.of("text", "Hello"), 401);
        var empty = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "   "), 400);
        assertThat(empty.path("code").asString()).isEqualTo("LIVE_CHAT_INVALID");
        api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "a".repeat(201)), 400);
    }

    @Test
    void aSecondMessageRightAfterTheFirstIsTooFast() throws Exception {
        api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer), Map.of("text", "Một"), 200);

        var refused = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "Hai"), 429);

        assertThat(refused.path("code").asString()).isEqualTo("LIVE_CHAT_TOO_FAST");
        assertThat(refused.path("retryAfterSeconds").asInt()).isPositive();
    }

    @Test
    void aBroadcastThatIsNotLiveIsReadOnly() throws Exception {
        when(youtube.enabled()).thenReturn(true);
        when(youtube.broadcast(video))
                .thenReturn(Optional.of(new YouTubeChatSource.Broadcast(video, null, false, null)));

        var refused = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "Còn ai không"), 409);

        assertThat(refused.path("code").asString()).isEqualTo("LIVE_CHAT_CLOSED");
        assertThat(api.send(get(ROOT + "/live-chats/youtube/" + video), null, 200).path("open").asBoolean())
                .isFalse();
    }

    @Test
    void aWriterTakesDownTheirOwnMessageOnly() throws Exception {
        var written = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "Lỡ tay"), 200);
        String id = written.path("id").asString();

        api.send(as(post(ROOT + "/me/live-chat-messages/" + id + "/remove"), "someone-else"), null, 404);
        api.send(as(post(ROOT + "/me/live-chat-messages/" + id + "/remove"), viewer), null, 204);

        assertThat(api.send(get(ROOT + "/live-chats/youtube/" + video), null, 200).path("messages").isEmpty())
                .isTrue();
    }

    @Test
    void aModeratorHidesAMessageAndMutesItsWriter() throws Exception {
        var written = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "spam spam spam"), 200);
        String id = written.path("id").asString();

        api.send(as(post(ADMIN + "/live-chat-messages/" + id + "/moderate"), "mod", MODERATOR),
                Map.of("hidden", true), 204);
        var muted = api.send(as(post(ADMIN + "/live-chat-messages/" + id + "/mute"), "mod", MODERATOR),
                Map.of("hours", 24, "reason", "Spam"), 200);

        assertThat(muted.path("until").asString()).isNotBlank();
        assertThat(api.send(get(ROOT + "/live-chats/youtube/" + video), null, 200).path("messages").isEmpty())
                .isTrue();
        var moderated = api.send(as(get(ADMIN + "/live-chats/youtube/" + video + "/messages"), "mod", MODERATOR),
                null, 200);
        assertThat(moderated.get(0).path("hiddenAt").asString()).isNotBlank();
        assertThat(moderated.get(0).path("authorMutedUntil").asString()).isNotBlank();
        var refused = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "Cho em nói với"), 403);
        assertThat(refused.path("code").asString()).isEqualTo("LIVE_CHAT_MUTED");
    }

    @Test
    void aRoomWrittenInStaysWithTheModeratorsAfterItsViewersLeft() throws Exception {
        when(youtube.enabled()).thenReturn(true);
        when(youtube.broadcast(video))
                .thenReturn(Optional.of(new YouTubeChatSource.Broadcast(video, "BOX vs FPL", true, null)));
        api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer), Map.of("text", "Hay"), 200);

        var rooms = api.send(as(get(ADMIN + "/live-chats"), "mod", MODERATOR), null, 200);

        var room = rooms.valueStream().filter(entry -> entry.path("videoId").asString().equals(video)).findFirst()
                .orElseThrow();
        assertThat(room.path("title").asString()).isEqualTo("BOX vs FPL");
        assertThat(room.path("viewers").asInt()).isZero();
        assertThat(room.path("messages").asInt()).isEqualTo(1);
        assertThat(room.path("lastAt").asString()).isNotBlank();
    }

    @Test
    void onlyPublishersModerate() throws Exception {
        var written = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "Xin chào"), 200);
        String id = written.path("id").asString();

        api.send(as(post(ADMIN + "/live-chat-messages/" + id + "/moderate"), viewer), Map.of("hidden", true), 403);
        api.send(as(post(ADMIN + "/live-chat-messages/" + id + "/moderate"), "reader", "tournament:read"),
                Map.of("hidden", true), 403);
        api.send(as(post(ADMIN + "/live-chat-messages/" + id + "/mute"), "mod", MODERATOR),
                Map.of("hours", 9000), 400);
    }

    @Test
    void aFollowerFirstGetsTheRoomThenNewMessages() throws Exception {
        var opened = mvc.perform(get(ROOT + "/live-chats/youtube/" + video + "/events"))
                .andExpect(request().asyncStarted()).andReturn();

        await().atMost(Duration.ofSeconds(5))
                .until(() -> opened.getResponse().getContentAsString().contains("event:state"));
        String id = api.send(as(post(ROOT + "/me/live-chats/youtube/" + video + "/messages"), viewer),
                Map.of("text", "Vào xem rồi"), 200).path("id").asString();

        await().atMost(Duration.ofSeconds(5)).until(
                () -> opened.getResponse().getContentAsString(StandardCharsets.UTF_8).contains("\"" + id + "\""));
        assertThat(opened.getResponse().getContentType()).startsWith("text/event-stream");
        assertThat(api.send(as(get(ADMIN + "/live-chats"), "mod", MODERATOR), null, 200).toString())
                .contains(video);
    }

    private static String videoId() {
        var random = ThreadLocalRandom.current();
        var id = new StringBuilder();
        for (int i = 0; i < 11; i++) {
            id.append(LETTERS.charAt(random.nextInt(LETTERS.length())));
        }
        return id.toString();
    }
}
