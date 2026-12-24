package com.wikiaov.community.tournament.internal.tiers.domain;

/** What a tournament's points come from, each with the most it can give. Together they give 100. */
public enum TierCriterion {
    /** How close the event stands to the international stage. */
    ROLE(30),
    /** How its teams do at international events around that time. */
    FIELD(20),
    /** Its prize money beside that of the international events of today. */
    PRIZE(20),
    /** Its draft rules beside those of the international events of today. */
    DRAFT(10),
    /** How much of it can still be watched. */
    VIDEO(10),
    /** How long ago it was played. */
    YEAR(10);

    private final int most;

    TierCriterion(int most) {
        this.most = most;
    }

    public int most() {
        return most;
    }
}
