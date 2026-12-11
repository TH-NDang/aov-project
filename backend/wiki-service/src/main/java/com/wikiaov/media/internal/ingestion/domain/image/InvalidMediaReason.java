package com.wikiaov.media.internal.ingestion.domain.image;

/** Why bytes were refused. Sent to clients as {@code context.reason} of {@code INVALID_MEDIA_OBJECT}. */
public enum InvalidMediaReason {
    EMPTY,
    UNSUPPORTED_FORMAT,
    CORRUPT_IMAGE,
    TOO_LARGE,
    DIMENSION_TOO_LARGE,
    TOO_MANY_PIXELS,
    /** The same bytes were a version of this image whose bytes were deleted; they stay refused. */
    DELETED
}
