package com.wikiaov.community.community.internal.library.domain;

/**
 * Who runs a channel of the library. An official channel of the game is the library itself; a creator's channel only
 * lends its tips on heroes, which wait for an editor and stay out of the official rows (ADR-057).
 */
public enum ChannelKind {
    OFFICIAL,
    CREATOR
}
