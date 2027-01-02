package com.wikiaov.community.community.internal.collections.domain;

/** Who sees a collection: everybody, its owner alone, or its owner alone because moderation took it down. */
public enum CollectionStatus {
    PUBLIC,
    PRIVATE,
    HIDDEN
}
