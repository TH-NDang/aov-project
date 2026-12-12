package com.wikiaov.hero.internal.gallery.domain;

/** What a gallery image shows (ADR-027). */
public enum HeroGalleryKind {
    HERO_ART,
    SKIN,
    SKILL,
    STICKER,
    /**
     * One state of the hero's look, or of the skin the part key names, such as each body of a hero with two (ADR-056).
     * The caption names the state; lists show the states of a look in turn, in gallery order.
     */
    STATE,
    OTHER
}
