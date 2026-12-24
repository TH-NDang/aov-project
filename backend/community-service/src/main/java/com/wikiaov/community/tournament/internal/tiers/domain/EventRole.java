package com.wikiaov.community.tournament.internal.tiers.domain;

/** How close an event stands to the international stage, with the points it gives (ADR-078). */
public enum EventRole {
    /** A main event with teams of three regions or more, none of them half of the field. */
    INTERNATIONAL(30),
    /** A league or cup of a region that sends teams to international events. */
    TOP_LEAGUE(16),
    /** A league or cup whose teams hardly reach international events. */
    SECOND_LEAGUE(10),
    /** A qualifier or wildcard of an international event. */
    INTERNATIONAL_QUALIFIER(10),
    /** Another part of an international event, such as its women's cup: teams play for that part alone. */
    INTERNATIONAL_PART(10),
    /** A qualifier or promotion round of any other event. */
    QUALIFIER(5),
    /** Another part of any other event. */
    PART(5),
    /** A show match, a friendly or a training camp: played for no place, so always in the last tier. */
    SHOW(0),
    /** A contest of single players: it says nothing of the teams, so always in the last tier too. */
    SOLO(0);

    private final int points;

    EventRole(int points) {
        this.points = points;
    }

    public int points() {
        return points;
    }
}
