package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * How far side A stands above side B, on the scale of {@link Strengths}, told by where it comes from. A part below 0
 * speaks for side B.
 */
public record Lead(
        double results,
        double form,
        double experience
) {
    /** What a part of a lead comes from. */
    public enum Factor {
        /** Every result of the teams so far, the old ones counting less, and those of their regions abroad. */
        RESULTS,
        /** The results of the last weeks, on top of what they say about the team in the long run. */
        FORM,
        /** How many games the players have behind them, in this team or another. */
        EXPERIENCE
    }

    public double total() {
        return results + form + experience;
    }

    /** The parts in the order they are told. */
    public Map<Factor, Double> parts() {
        var parts = new LinkedHashMap<Factor, Double>();
        parts.put(Factor.RESULTS, results);
        parts.put(Factor.FORM, form);
        parts.put(Factor.EXPERIENCE, experience);

        return parts;
    }
}
