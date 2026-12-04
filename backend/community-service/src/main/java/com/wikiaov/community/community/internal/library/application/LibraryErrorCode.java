package com.wikiaov.community.community.internal.library.application;

import com.wikiaov.community.platform.ApiErrorCode;
import org.springframework.http.HttpStatus;

public enum LibraryErrorCode implements ApiErrorCode {
    /** No video of the library has this id, or the Wiki does not show it. */
    LIBRARY_VIDEO_NOT_FOUND(HttpStatus.NOT_FOUND),
    /** The library reads no channel with this id. */
    LIBRARY_CHANNEL_NOT_FOUND(HttpStatus.NOT_FOUND),
    /** The video or channel changed since the editor read it. */
    LIBRARY_CONFLICT(HttpStatus.CONFLICT),
    /** The edit names an unknown hero, too many heroes or ids, or a link that is no YouTube channel. */
    LIBRARY_INVALID_EDIT(HttpStatus.UNPROCESSABLE_CONTENT),
    /** YouTube cannot be read now: the Data API is off, today's share of it is spent or it did not answer. */
    LIBRARY_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE);

    private final HttpStatus status;

    LibraryErrorCode(HttpStatus status) {
        this.status = status;
    }

    @Override
    public HttpStatus status() {
        return status;
    }

    @Override
    public String title() {
        return "Video library request failed";
    }
}
