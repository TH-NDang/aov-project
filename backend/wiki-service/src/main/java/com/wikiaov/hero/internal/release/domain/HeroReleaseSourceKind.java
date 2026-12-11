package com.wikiaov.hero.internal.release.domain;

/**
 * What a source of a release date is (ADR-053). Only the market's own official sources can carry its date; a
 * cross-check is kept so a reviewer can see what another market or a fan wiki says.
 */
public enum HeroReleaseSourceKind {
    /** The game's patch notes in the market. */
    PATCH_NOTE,
    /** Another official post in the market: a sale, an event, a season calendar. */
    OFFICIAL_POST,
    /** A video on an official channel of the market. */
    OFFICIAL_VIDEO,
    /** Another market or a fan wiki, read only to compare. */
    CROSS_CHECK,
    OTHER;

    /** Whether the date may rest on this source; a cross-check never carries it. */
    public boolean carriesDate() {
        return this != CROSS_CHECK;
    }
}
