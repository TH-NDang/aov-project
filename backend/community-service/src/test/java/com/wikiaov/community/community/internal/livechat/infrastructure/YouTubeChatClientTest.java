package com.wikiaov.community.community.internal.livechat.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import com.wikiaov.community.community.internal.livechat.domain.ChatMessage.Badge;
import com.wikiaov.community.community.internal.livechat.domain.ChatSource;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/** What the Data API answers for a live chat, read as the room shows it. */
class YouTubeChatClientTest {
    private static final JsonMapper JSON = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();

    @Test
    void textAndPaidMessagesAreShownWithTheirWritersBadges() {
        var page = YouTubeChatClient.page(JSON.readValue("""
                {"pollingIntervalMillis": 4200, "nextPageToken": "next",
                 "items": [
                  {"id": "m1", "snippet": {"type": "textMessageEvent", "publishedAt": "2026-12-04T10:00:00Z",
                     "displayMessage": " SGP vô địch! "},
                   "authorDetails": {"displayName": "Liên Quân Fan", "profileImageUrl": "https://yt3.ggpht.com/a",
                     "isChatModerator": true, "isChatSponsor": true}},
                  {"id": "m2", "snippet": {"type": "superChatEvent", "publishedAt": "2026-12-04T10:00:05Z",
                     "displayMessage": "", "superChatDetails": {"amountDisplayString": "₫50.000"}},
                   "authorDetails": {"displayName": "Donor", "profileImageUrl": "http://insecure/a"}},
                  {"id": "m3", "snippet": {"type": "pollEvent", "displayMessage": "Who wins?"}}
                 ]}
                """, YouTubeChatClient.MessageList.class));

        assertThat(page.messages()).hasSize(2);
        var first = page.messages().getFirst();
        assertThat(first.id()).isEqualTo(ChatMessage.YOUTUBE_PREFIX + "m1");
        assertThat(first.source()).isEqualTo(ChatSource.YOUTUBE);
        assertThat(first.text()).isEqualTo("SGP vô địch!");
        assertThat(first.at()).isEqualTo(Instant.parse("2026-12-04T10:00:00Z"));
        assertThat(first.badges()).containsExactlyInAnyOrder(Badge.MODERATOR, Badge.MEMBER);
        assertThat(first.authorAvatarUrl()).isEqualTo("https://yt3.ggpht.com/a");
        var paid = page.messages().get(1);
        assertThat(paid.paid()).isEqualTo("₫50.000");
        assertThat(paid.authorAvatarUrl()).isNull();
        assertThat(page.nextPageToken()).isEqualTo("next");
        assertThat(page.pause()).isEqualTo(Duration.ofMillis(4200));
        assertThat(page.ended()).isFalse();
    }

    @Test
    void aDeletedMessageAndTheEndOfTheChatAreReported() {
        var page = YouTubeChatClient.page(JSON.readValue("""
                {"items": [
                  {"id": "d1", "snippet": {"type": "messageDeletedEvent",
                     "messageDeletedDetails": {"deletedMessageId": "m1"}}},
                  {"id": "e1", "snippet": {"type": "chatEndedEvent"}}
                 ]}
                """, YouTubeChatClient.MessageList.class));

        assertThat(page.messages()).isEmpty();
        assertThat(page.deleted()).containsExactly(ChatMessage.YOUTUBE_PREFIX + "m1");
        assertThat(page.ended()).isTrue();
    }

    @Test
    void aLiveVideoGivesItsChatAndAnEndedOneNone() {
        var live = YouTubeChatClient.broadcast(JSON.readValue("""
                {"id": "zrmBrMzQbJ0", "snippet": {"liveBroadcastContent": "live"},
                 "liveStreamingDetails": {"activeLiveChatId": "Cg0KC3pybUJyTXpRYkow"}}
                """, YouTubeChatClient.VideoItem.class));
        var ended = YouTubeChatClient.broadcast(JSON.readValue("""
                {"id": "zrmBrMzQbJ0", "snippet": {"liveBroadcastContent": "none"},
                 "liveStreamingDetails": {"actualEndTime": "2026-12-04T12:00:00Z"}}
                """, YouTubeChatClient.VideoItem.class));

        assertThat(live.live()).isTrue();
        assertThat(live.chatId()).isEqualTo("Cg0KC3pybUJyTXpRYkow");
        assertThat(ended.live()).isFalse();
        assertThat(ended.chatId()).isNull();
    }
}
