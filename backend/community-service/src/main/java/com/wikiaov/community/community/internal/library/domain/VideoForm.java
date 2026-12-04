package com.wikiaov.community.community.internal.library.domain;

/**
 * The shape of an upload. {@link #SHORT} plays upright and comes from the channel's Shorts list; {@link #LIVE} is the
 * recording of a live broadcast, kept only so that it is not read again and never shown.
 */
public enum VideoForm {
    VIDEO,
    SHORT,
    LIVE
}
