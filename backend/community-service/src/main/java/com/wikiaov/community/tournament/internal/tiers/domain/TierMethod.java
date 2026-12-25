package com.wikiaov.community.tournament.internal.tiers.domain;

/** A way tournaments were put in tiers, the oldest first. A new way gets a name of its own: the old ones stay on record. */
public enum TierMethod {
    /** The tier of the site the tournament was imported from. */
    SOURCE,
    /** By the event's way to the international stage (ADR-076). */
    ROUTE,
    /** By points out of six criteria (ADR-078). */
    POINTS
}
