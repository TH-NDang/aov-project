package com.wikiaov.community.community.internal.domain;

/** Where a reader's request stands, to manage a page or to have a channel listed: waiting, approved or rejected. */
public enum ClaimStatus {
    PENDING,
    APPROVED,
    REJECTED
}
