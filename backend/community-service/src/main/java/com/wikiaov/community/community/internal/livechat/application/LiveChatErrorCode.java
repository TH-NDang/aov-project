package com.wikiaov.community.community.internal.livechat.application;

import com.wikiaov.community.platform.ApiErrorCode;
import org.springframework.http.HttpStatus;

public enum LiveChatErrorCode implements ApiErrorCode {
    /** The site shows no such broadcast, so it has no chat room; or no such message. */
    LIVE_CHAT_NOT_FOUND(HttpStatus.NOT_FOUND),
    /** The broadcast is not live, so its room is read only. */
    LIVE_CHAT_CLOSED(HttpStatus.CONFLICT),
    /** A moderator stopped the account from writing until {@code until}. */
    LIVE_CHAT_MUTED(HttpStatus.FORBIDDEN),
    /** The message is empty or too long. */
    LIVE_CHAT_INVALID(HttpStatus.BAD_REQUEST),
    /** The account writes faster than the room allows, or repeats itself; {@code retryAfterSeconds} says when to. */
    LIVE_CHAT_TOO_FAST(HttpStatus.TOO_MANY_REQUESTS),
    /** Too many viewers follow rooms now. */
    LIVE_CHAT_FULL(HttpStatus.SERVICE_UNAVAILABLE);

    private final HttpStatus status;

    LiveChatErrorCode(HttpStatus status) {
        this.status = status;
    }

    @Override
    public HttpStatus status() {
        return status;
    }

    @Override
    public String title() {
        return "Live chat request failed";
    }
}
