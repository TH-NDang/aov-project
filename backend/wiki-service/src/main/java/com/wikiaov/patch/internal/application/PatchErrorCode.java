package com.wikiaov.patch.internal.application;

import com.wikiaov.platform.ApiErrorCode;
import org.springframework.http.HttpStatus;

public enum PatchErrorCode implements ApiErrorCode {
    PATCH_NOT_FOUND(HttpStatus.NOT_FOUND),
    PATCH_CONTEXT_UNAVAILABLE(HttpStatus.UNPROCESSABLE_ENTITY),
    PATCH_INVALID(HttpStatus.UNPROCESSABLE_ENTITY),
    /** The test server day of a build that is not out keeps its values out of a later patch that is (ADR-091). */
    PATCH_TEST_DAY_IN_USE(HttpStatus.UNPROCESSABLE_ENTITY),
    PATCH_CONFLICT(HttpStatus.CONFLICT);

    private final HttpStatus status;

    PatchErrorCode(HttpStatus status) {
        this.status = status;
    }

    @Override
    public HttpStatus status() {
        return status;
    }

    @Override
    public String title() {
        return "Patch request failed";
    }
}
