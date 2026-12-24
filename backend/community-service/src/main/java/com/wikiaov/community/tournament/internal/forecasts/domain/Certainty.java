package com.wikiaov.community.tournament.internal.forecasts.domain;

/** How sure a forecast is, by the chance it gives the team ahead. */
public enum Certainty {
    /** Close to a coin toss: hardly anything speaks for either team. */
    EVEN(0.5),
    SLIGHT(0.55),
    CLEAR(0.7);

    private final double from;

    Certainty(double from) {
        this.from = from;
    }

    /** The smallest chance of the team ahead that counts as this sure. */
    public double from() {
        return from;
    }

    /** {@code chance} is that of either team. */
    public static Certainty of(double chance) {
        double ahead = Math.max(chance, 1 - chance);

        return ahead >= CLEAR.from ? CLEAR : ahead >= SLIGHT.from ? SLIGHT : EVEN;
    }
}
