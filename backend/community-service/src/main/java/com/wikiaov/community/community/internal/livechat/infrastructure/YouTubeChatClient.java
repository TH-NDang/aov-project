package com.wikiaov.community.community.internal.livechat.infrastructure;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.wikiaov.community.community.internal.livechat.application.LiveChatSettings;
import com.wikiaov.community.community.internal.livechat.application.port.YouTubeChatSource;
import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import com.wikiaov.community.community.internal.livechat.domain.ChatMessage.Badge;
import com.wikiaov.community.community.internal.livechat.domain.ChatSource;
import java.net.http.HttpClient;
import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * The chat of a YouTube broadcast over the Data API v3 (ADR-046). The key travels in the {@code X-Goog-Api-Key} header,
 * never in the address, so no error message or access log can show it.
 */
@Component
class YouTubeChatClient implements YouTubeChatSource {
    /** Messages YouTube shows in its chat with text of their own; others (polls, bans, mode changes) are left out. */
    private static final Set<String> SHOWN = Set.of("textMessageEvent", "superChatEvent", "superStickerEvent",
            "newSponsorEvent", "memberMilestoneChatEvent", "membershipGiftingEvent", "giftMembershipReceivedEvent");
    private static final Pattern REASON = Pattern.compile("\"reason\"\\s*:\\s*\"([^\"]+)\"");
    private static final List<String> QUOTA_REASONS = List.of("quotaExceeded", "dailyLimitExceeded",
            "rateLimitExceeded");
    private static final List<String> ENDED_REASONS = List.of("liveChatEnded", "liveChatDisabled",
            "liveChatNotFound", "forbidden");
    private static final int MAX_TEXT = 400;
    private final RestClient api;
    private final boolean enabled;

    YouTubeChatClient(LiveChatSettings settings) {
        var factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build());
        factory.setReadTimeout(Duration.ofSeconds(8));
        var client = RestClient.builder().baseUrl(settings.youtubeApiUrl()).requestFactory(factory)
                .defaultHeader("User-Agent", "aov-community-service");
        if (settings.youtubeApiKey() != null) {
            client.defaultHeader("X-Goog-Api-Key", settings.youtubeApiKey());
        }
        api = client.build();
        enabled = settings.youtube();
    }

    @Override
    public boolean enabled() {
        return enabled;
    }

    @Override
    public Optional<Broadcast> broadcast(String videoId) {
        VideoList list = call("YouTube videos", () -> api.get()
                .uri(uri -> uri.path("/videos").queryParam("part", "snippet,liveStreamingDetails")
                        .queryParam("id", videoId).build())
                .retrieve().body(VideoList.class));
        if (list == null || list.items() == null) {
            return Optional.empty();
        }
        return list.items().stream().filter(Objects::nonNull).filter(item -> videoId.equals(item.id())).findFirst()
                .map(YouTubeChatClient::broadcast);
    }

    static Broadcast broadcast(VideoItem item) {
        boolean live = item.snippet() != null && "live".equals(item.snippet().liveBroadcastContent());
        var details = item.liveStreamingDetails();
        String chatId = details == null || blank(details.activeLiveChatId()) ? null : details.activeLiveChatId();
        return new Broadcast(item.id(), item.snippet() == null ? null : item.snippet().title(), live, chatId);
    }

    @Override
    public Page messages(String liveChatId, @Nullable String pageToken) {
        MessageList list = call("YouTube live chat", () -> api.get().uri(uri -> {
            uri.path("/liveChat/messages").queryParam("liveChatId", liveChatId)
                    .queryParam("part", "snippet,authorDetails").queryParam("maxResults", 200)
                    .queryParam("profileImageSize", 64);
            if (pageToken != null) {
                uri.queryParam("pageToken", pageToken);
            }
            return uri.build();
        }).retrieve().body(MessageList.class));
        return page(list);
    }

    static Page page(@Nullable MessageList list) {
        if (list == null) {
            return new Page(List.of(), List.of(), null, Duration.ZERO, false);
        }
        var messages = new ArrayList<ChatMessage>();
        var deleted = new ArrayList<String>();
        boolean ended = list.offlineAt() != null;
        for (var item : list.items() == null ? List.<MessageItem>of() : list.items()) {
            if (item == null || item.snippet() == null || item.id() == null) {
                continue;
            }
            var snippet = item.snippet();
            if ("messageDeletedEvent".equals(snippet.type()) && snippet.messageDeletedDetails() != null
                    && !blank(snippet.messageDeletedDetails().deletedMessageId())) {
                deleted.add(ChatMessage.YOUTUBE_PREFIX + snippet.messageDeletedDetails().deletedMessageId());
            } else if ("chatEndedEvent".equals(snippet.type())) {
                ended = true;
            } else if (SHOWN.contains(snippet.type())) {
                message(item).ifPresent(messages::add);
            }
        }
        long wait = list.pollingIntervalMillis() == null ? 0 : Math.max(0, list.pollingIntervalMillis());
        return new Page(messages, deleted, blank(list.nextPageToken()) ? null : list.nextPageToken(),
                Duration.ofMillis(wait), ended);
    }

    private static Optional<ChatMessage> message(MessageItem item) {
        var snippet = item.snippet();
        var author = item.authorDetails();
        String text = snippet.displayMessage() == null ? "" : snippet.displayMessage().strip();
        String paid = snippet.superChatDetails() != null
                ? snippet.superChatDetails().amountDisplayString()
                : snippet.superStickerDetails() != null ? snippet.superStickerDetails().amountDisplayString() : null;
        if (text.isEmpty() && paid == null) {
            return Optional.empty();
        }
        Instant at;
        try {
            at = snippet.publishedAt() == null
                    ? Instant.now()
                    : OffsetDateTime.parse(snippet.publishedAt()).toInstant();
        } catch (DateTimeException unreadable) {
            at = Instant.now();
        }
        var badges = EnumSet.noneOf(Badge.class);
        if (author != null) {
            if (Boolean.TRUE.equals(author.isChatOwner())) {
                badges.add(Badge.OWNER);
            }
            if (Boolean.TRUE.equals(author.isChatModerator())) {
                badges.add(Badge.MODERATOR);
            }
            if (Boolean.TRUE.equals(author.isChatSponsor())) {
                badges.add(Badge.MEMBER);
            }
            if (Boolean.TRUE.equals(author.isVerified())) {
                badges.add(Badge.VERIFIED);
            }
        }
        String name = author == null || blank(author.displayName()) ? "YouTube" : author.displayName().strip();
        String avatar = author == null || author.profileImageUrl() == null
                || !author.profileImageUrl().startsWith("https://") ? null : author.profileImageUrl();
        if (text.length() > MAX_TEXT) {
            text = text.substring(0, MAX_TEXT).strip() + "…";
        }
        return Optional.of(new ChatMessage(ChatMessage.YOUTUBE_PREFIX + item.id(), ChatSource.YOUTUBE, name, avatar,
                null, null, badges, text, at, blank(paid) ? null : paid));
    }

    private static boolean blank(@Nullable String value) {
        return value == null || value.isBlank();
    }

    /** One request; failures become {@link Unavailable}, marked as the end of the chat or a quota refusal. */
    private static <T> T call(String what, Supplier<T> request) {
        try {
            return request.get();
        } catch (RestClientResponseException failure) {
            var matcher = REASON.matcher(failure.getResponseBodyAsString());
            var reason = matcher.find() ? matcher.group(1) : "";
            int status = failure.getStatusCode().value();
            boolean ended = (status == 403 || status == 404) && ENDED_REASONS.contains(reason);
            throw new Unavailable(what + " answered " + status + (reason.isEmpty() ? "" : " (" + reason + ")"),
                    QUOTA_REASONS.contains(reason), ended);
        } catch (ResourceAccessException failure) {
            throw new Unavailable(what + " could not be reached", false, false);
        } catch (RestClientException failure) {
            throw new Unavailable(what + " answered something unreadable", false, false);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record VideoList(
            List<VideoItem> items
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record VideoItem(
            String id,
            VideoSnippet snippet,
            StreamingDetails liveStreamingDetails
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record VideoSnippet(
            String title,
            String liveBroadcastContent
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record StreamingDetails(
            String activeLiveChatId,
            String actualEndTime
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record MessageList(
            List<MessageItem> items,
            String nextPageToken,
            Long pollingIntervalMillis,
            String offlineAt
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record MessageItem(
            String id,
            MessageSnippet snippet,
            AuthorDetails authorDetails
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record MessageSnippet(
            String type,
            String publishedAt,
            String displayMessage,
            PaidDetails superChatDetails,
            PaidDetails superStickerDetails,
            DeletedDetails messageDeletedDetails
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record PaidDetails(
            String amountDisplayString
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record DeletedDetails(
            String deletedMessageId
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record AuthorDetails(
            String displayName,
            String profileImageUrl,
            Boolean isVerified,
            Boolean isChatOwner,
            Boolean isChatSponsor,
            Boolean isChatModerator
    ) {
    }
}
