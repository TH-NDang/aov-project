package com.wikiaov.hero.internal.shop.domain;

/** Whether a market's shop sells a hero on a given day (03, hero shop). */
public enum HeroAvailability {
    ON_SALE,
    NOT_OPEN,
    COMING_SOON,
    /** Checked: the market does not have the hero at all, unlike {@link #NOT_OPEN}, which only stops selling it. */
    NOT_RELEASED,
    UNKNOWN
}
