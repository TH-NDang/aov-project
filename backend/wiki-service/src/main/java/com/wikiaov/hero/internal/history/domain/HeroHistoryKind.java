package com.wikiaov.hero.internal.history.domain;

/** What an editorial moment of a hero's history tells (ADR-044). */
public enum HeroHistoryKind {
    /**
     * The hero came out. The recorded patch changes already mark the release of later heroes; this one is for a release
     * before them or one told with more, and takes the place of the recorded one on the same patch.
     */
    RELEASE,
    /** The hero took the place of a removed hero, such as Kaine for Batman; the former name is the removed hero. */
    REPLACED,
    /** The hero itself was renamed; the former name is the old name. */
    RENAMED,
    /** The hero's art or model changed; the images show the old look. */
    NEW_LOOK,
    /** Any other moment worth remembering, such as an event, a record or a story beat. */
    MOMENT;

    /** Whether an entry of this kind names what the hero was called before. */
    public boolean namesFormer() {
        return this == REPLACED || this == RENAMED;
    }
}
