package com.wikiaov.community.community.internal.channels.domain;

/**
 * The lists YouTube keeps of a channel's uploads by their shape, each a playlist of its own: long videos, Shorts, and
 * broadcasts whether they are on or over. The three together hold every upload once.
 */
public enum UploadForm {
    VIDEO("UULF"),
    SHORT("UUSH"),
    LIVE("UULV");

    private final String prefix;

    UploadForm(String prefix) {
        this.prefix = prefix;
    }

    /** The id of this list of the channel ({@code UC…}). */
    public String listOf(String channelId) {
        return prefix + channelId.substring(2);
    }
}
