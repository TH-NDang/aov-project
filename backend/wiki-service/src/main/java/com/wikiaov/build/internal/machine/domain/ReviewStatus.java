package com.wikiaov.build.internal.machine.domain;

/** Whether an editor let a machine build through; only an approved one is public. */
public enum ReviewStatus {
    WAITING,
    APPROVED,
    REJECTED
}
