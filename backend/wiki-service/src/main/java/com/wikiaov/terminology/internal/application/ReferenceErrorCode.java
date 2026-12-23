package com.wikiaov.terminology.internal.application;

import com.wikiaov.platform.ApiErrorCode;
import org.springframework.http.HttpStatus;

public enum ReferenceErrorCode implements ApiErrorCode {
    REFERENCE_INVALID_SETTINGS(HttpStatus.UNPROCESSABLE_ENTITY),
    REFERENCE_INVALID_LOCALE(HttpStatus.UNPROCESSABLE_ENTITY),
    REFERENCE_VERSION_CONFLICT(HttpStatus.CONFLICT),
    REFERENCE_TERM_NOT_FOUND(HttpStatus.NOT_FOUND),
    REFERENCE_SLUG_INVALID(HttpStatus.BAD_REQUEST),
    REFERENCE_SLUG_TAKEN(HttpStatus.CONFLICT),
    REFERENCE_CLIP_INVALID(HttpStatus.UNPROCESSABLE_ENTITY),
    REFERENCE_CLIP_NOT_FOUND(HttpStatus.NOT_FOUND);

    private final HttpStatus status;

    ReferenceErrorCode(HttpStatus status) {
        this.status = status;
    }

    @Override
    public HttpStatus status() {
        return status;
    }

    @Override
    public String title() {
        return "Reference settings request failed";
    }
}
