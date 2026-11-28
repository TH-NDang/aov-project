package com.wikiaov.item.internal.application;

import com.wikiaov.platform.ApiErrorCode;
import org.springframework.http.HttpStatus;

public enum ItemErrorCode implements ApiErrorCode {
    ITEM_NOT_FOUND(HttpStatus.NOT_FOUND),
    ITEM_REVISION_NOT_FOUND(HttpStatus.NOT_FOUND),
    ITEM_CONFLICT(HttpStatus.CONFLICT),
    ITEM_INVALID_CONTENT(HttpStatus.UNPROCESSABLE_ENTITY),
    ITEM_SLUG_INVALID(HttpStatus.BAD_REQUEST),
    ITEM_SLUG_TAKEN(HttpStatus.CONFLICT);

    private final HttpStatus status;

    ItemErrorCode(HttpStatus status) {
        this.status = status;
    }

    @Override
    public HttpStatus status() {
        return status;
    }

    @Override
    public String title() {
        return "Item request failed";
    }
}
