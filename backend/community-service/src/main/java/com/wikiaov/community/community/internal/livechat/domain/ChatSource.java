package com.wikiaov.community.community.internal.livechat.domain;

/**
 * Where a message was written: in the site's own room, or in the chat of the platform that broadcasts. Further
 * platforms join here, each read through a port of its own (ADR-046).
 */
public enum ChatSource {
    SITE,
    YOUTUBE
}
