package com.wikiaov.arcana.internal.application;

import com.wikiaov.platform.ApiErrorCode;
import org.springframework.http.HttpStatus;

public enum ArcanaErrorCode implements ApiErrorCode {
    ARCANA_NOT_FOUND(HttpStatus.NOT_FOUND),
    ARCANA_REVISION_NOT_FOUND(HttpStatus.NOT_FOUND),
    ARCANA_CONFLICT(HttpStatus.CONFLICT),
    ARCANA_INVALID_CONTENT(HttpStatus.UNPROCESSABLE_ENTITY),
    ARCANA_SLUG_INVALID(HttpStatus.BAD_REQUEST),
    ARCANA_SLUG_TAKEN(HttpStatus.CONFLICT);

    private final HttpStatus status;

    ArcanaErrorCode(HttpStatus status) {
        this.status = status;
    }

    @Override
    public HttpStatus status() {
        return status;
    }

    @Override
    public String title() {
        return "Arcana request failed";
    }
}
