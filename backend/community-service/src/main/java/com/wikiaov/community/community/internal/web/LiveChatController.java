package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.livechat.application.ChatHub;
import com.wikiaov.community.community.internal.livechat.application.LiveChatSettings;
import com.wikiaov.community.community.internal.livechat.application.LiveChats;
import com.wikiaov.community.community.internal.livechat.application.LiveChats.FollowedRoom;
import com.wikiaov.community.community.internal.livechat.application.LiveChats.RoomView;
import com.wikiaov.community.community.internal.livechat.application.ModeratedMessage;
import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
class LiveChatController implements LiveChatApi {
    private static final String ROOM = "/live-chats/{platform}/{videoId}";
    private final LiveChats chats;
    private final LiveChatSettings settings;
    private final HttpServletRequest request;

    LiveChatController(LiveChats chats, LiveChatSettings settings, HttpServletRequest request) {
        this.chats = chats;
        this.settings = settings;
        this.request = request;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + ROOM, version = "1")
    public RoomView room(@PathVariable String platform, @PathVariable String videoId) {
        QueryParameters.requireOnly(request, Set.of());
        return chats.room(platform, videoId);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + ROOM + "/events", version = "1")
    public SseEmitter events(@PathVariable String platform, @PathVariable String videoId,
            @RequestParam(required = false) @Nullable String translate) {
        QueryParameters.requireOnly(request, Set.of("translate"));
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes
                && attributes.getResponse() != null) {
            // Proxies pass each event on as it comes, and nothing keeps a copy.
            attributes.getResponse().setHeader("X-Accel-Buffering", "no");
            attributes.getResponse().setHeader("Cache-Control", "no-store");
        }
        var emitter = new SseEmitter(settings.streamTimeout().toMillis());
        var outbox = new SseOutbox(emitter);
        ChatHub.Subscription subscription = chats.follow(platform, videoId,
                translate == null || translate.isBlank() ? null : translate, outbox);
        outbox.onClose(subscription::close);
        emitter.onCompletion(subscription::close);
        emitter.onTimeout(subscription::close);
        emitter.onError(failure -> subscription.close());
        return emitter;
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me" + ROOM + "/messages", version = "1")
    public ChatMessage write(@PathVariable String platform, @PathVariable String videoId,
            @RequestBody Message body) {
        return chats.write(platform, videoId, body.text());
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/live-chat-messages/{id}/remove", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable UUID id) {
        chats.remove(id);
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + "/live-chats", version = "1")
    public List<FollowedRoom> followed() {
        QueryParameters.requireOnly(request, Set.of());
        return chats.followed();
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + ROOM + "/messages", version = "1")
    public List<ModeratedMessage> moderated(@PathVariable String platform, @PathVariable String videoId) {
        QueryParameters.requireOnly(request, Set.of());
        return chats.moderated(platform, videoId);
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/live-chat-messages/{id}/moderate", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void moderate(@PathVariable UUID id, @RequestBody Moderation body) {
        chats.moderate(id, body.hidden());
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/live-chat-messages/{id}/mute", version = "1")
    public Map<String, @Nullable Instant> mute(@PathVariable UUID id, @RequestBody Mute body) {
        var answer = new HashMap<String, @Nullable Instant>();
        answer.put("until", chats.mute(id, body.hours(), body.reason()));
        return answer;
    }
}
