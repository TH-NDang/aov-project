package com.wikiaov.community.community.internal.suggestions.application;

import com.wikiaov.community.platform.ApiErrorCode;
import org.springframework.http.HttpStatus;

public enum SuggestionErrorCode implements ApiErrorCode {
    CHANNEL_SUGGESTION_NOT_FOUND(HttpStatus.NOT_FOUND),
    /** The link names no YouTube channel: it is one of a video, a playlist or another site. */
    CHANNEL_SUGGESTION_NO_CHANNEL(HttpStatus.UNPROCESSABLE_CONTENT),
    /** A page has the channel already; {@code pageCode}, {@code pageKind} and {@code pageName} say which. */
    CHANNEL_SUGGESTION_LISTED(HttpStatus.CONFLICT),
    /** The account waits for an answer about this channel. */
    CHANNEL_SUGGESTION_WAITING(HttpStatus.CONFLICT),
    /** The suggestion was answered before. */
    CHANNEL_SUGGESTION_ANSWERED(HttpStatus.CONFLICT),
    /** The account waits for too many answers; {@code limit} says how many it may. */
    CHANNEL_SUGGESTION_TOO_MANY(HttpStatus.TOO_MANY_REQUESTS);

    private final HttpStatus status;

    SuggestionErrorCode(HttpStatus status) {
        this.status = status;
    }

    @Override
    public HttpStatus status() {
        return status;
    }

    @Override
    public String title() {
        return "Channel suggestion failed";
    }
}
