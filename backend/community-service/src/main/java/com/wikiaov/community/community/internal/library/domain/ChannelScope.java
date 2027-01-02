package com.wikiaov.community.community.internal.library.domain;

/** Which uploads of a channel the library keeps: all of them, or only those that follow a player (ADR-109). */
public enum ChannelScope {
    ALL,
    PLAYER_VIEW
}
