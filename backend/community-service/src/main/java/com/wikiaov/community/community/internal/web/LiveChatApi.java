package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.livechat.application.LiveChats.FollowedRoom;
import com.wikiaov.community.community.internal.livechat.application.LiveChats.RoomView;
import com.wikiaov.community.community.internal.livechat.application.ModeratedMessage;
import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ProblemDetail;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Tag(name = "live-chat")
public interface LiveChatApi {
    @Operation(operationId = "liveChatApi_room", summary = "The chat beside a live broadcast", description = "Public. A room exists for a broadcast the site shows: a published page's live broadcast or a video a published competition links (ADR-046). `open` says whether signed-in accounts can write (the broadcast is live); `youtube` how the broadcast's own YouTube chat stands (ON, OFF, PAUSED when the day's quota is spent, ENDED); `messages` are the latest of both sources, oldest first. Each message has `source` SITE or YOUTUBE.", responses = {
            @ApiResponse(responseCode = "200", description = "The room.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "`LIVE_CHAT_NOT_FOUND`: the site shows no such broadcast.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    RoomView room(@Parameter(description = "The platform that broadcasts: youtube.") String platform,
            @Parameter(description = "The broadcast's video id.") String videoId);

    @Operation(operationId = "liveChatApi_events", summary = "Follow a chat room", description = "Public server-sent events. First `state` and `messages` (the latest), then `messages` as they come (`spreadMillis` > 0 for a batch of the YouTube chat that may be shown across that time), `hidden` {ids} for messages taken down, `state` {open,youtube,translation} when it changes, and with `translate` also `translations` {locale,texts} for messages in that language. A comment line keeps a quiet stream open. The stream ends after a while; browsers reconnect by themselves.", responses = {
            @ApiResponse(responseCode = "200", description = "The stream of events.", content = @Content(mediaType = "text/event-stream")),
            @ApiResponse(responseCode = "404", description = "`LIVE_CHAT_NOT_FOUND`: the site shows no such broadcast."),
            @ApiResponse(responseCode = "503", description = "`LIVE_CHAT_FULL`: too many viewers follow rooms now.")
    })
    SseEmitter events(String platform, String videoId,
            @Parameter(description = "A language to read the chat in, such as vi-VN; messages in another language are translated with the Claude API once for every viewer of that language.") @Nullable String translate);

    @Operation(operationId = "liveChatApi_write", summary = "Write in a chat room", description = "As the account signed in, while the broadcast is live. One line of at most 200 characters; spaces and line breaks become one space. One message every 2 seconds, 12 a minute, and the same message not twice within a minute.", responses = {
            @ApiResponse(responseCode = "200", description = "The message as viewers read it.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "`LIVE_CHAT_INVALID`: empty or too long.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "403", description = "`LIVE_CHAT_MUTED`: a moderator stopped this account until `until`.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "409", description = "`LIVE_CHAT_CLOSED`: the broadcast is not live.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "429", description = "`LIVE_CHAT_TOO_FAST`: too fast or repeated; `retryAfterSeconds` says when to try.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    ChatMessage write(String platform, String videoId, Message body);

    @Operation(operationId = "liveChatApi_remove", summary = "Take down one's own message")
    void remove(UUID id);

    @Operation(operationId = "liveChatApi_followed", summary = "Rooms followed now", description = "Needs tournament:publish. The rooms viewers follow in this process, with how many.")
    List<FollowedRoom> followed();

    @Operation(operationId = "liveChatApi_moderated", summary = "A room as a moderator reads it", description = "Needs tournament:publish. The site's own messages of the last 12 hours, oldest first, taken-down ones included, each with `hiddenAt` and `authorMutedUntil`.")
    List<ModeratedMessage> moderated(String platform, String videoId);

    @Operation(operationId = "liveChatApi_moderate", summary = "Take a message down or put it back", description = "Needs tournament:publish.")
    void moderate(UUID id, Moderation body);

    @Operation(operationId = "liveChatApi_mute", summary = "Stop a message's writer from chatting", description = "Needs tournament:publish. `hours` 1 to 8760 stops the writer of the message from writing in every room until then; 0 lets them write again. Answers {until}.")
    Map<String, @Nullable Instant> mute(UUID id, Mute body);

    record Message(
            String text
    ) {
    }

    record Moderation(
            boolean hidden
    ) {
    }

    record Mute(
            int hours,
            @Nullable String reason
    ) {
    }
}
