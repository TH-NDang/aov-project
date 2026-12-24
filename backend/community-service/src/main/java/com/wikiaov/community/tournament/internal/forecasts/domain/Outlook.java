package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.random.RandomGenerator;
import java.util.stream.IntStream;

/**
 * What may come of a match between two sides of which one stands above the other by an amount nobody knows exactly. The
 * same amount decides every game of the match, so games are not separate coin tosses: the winner of the first is likelier
 * to win the second. The amounts it may be are laid out on a grid with how likely each is; every game played shifts the
 * weights to the amounts that explain it.
 */
public final class Outlook {
    /** Forecasts made from the plain strengths were a little too sure of themselves; this much of the lead is kept. */
    private static final double CALM = 0.9;
    /** What one match day adds to or takes from a team, beyond its strength. */
    static final double DAY_VARIANCE = 0.25;

    /** The grid reaches five deviations to both sides in steps of a quarter. */
    private static final int REACH = 20;
    private static final double STEP = 0.25;

    private final double[] leads;
    private final double[] weights;

    private Outlook(double[] leads, double[] weights) {
        this.leads = leads;
        this.weights = weights;
    }

    /** A final score, and how likely the match ends with it. */
    public record ScoreChance(
            int a,
            int b,
            double chance
    ) {
    }

    /** The outlook before the first game, from how far side A stands above side B and how unsure that is. */
    public static Outlook of(double lead, double variance) {
        double spread = Math.sqrt(CALM * CALM * variance + DAY_VARIANCE);
        var places = IntStream.rangeClosed(-REACH, REACH).mapToDouble(place -> place * STEP).toArray();
        var leads = new double[places.length];
        var weights = new double[places.length];
        for (int i = 0; i < places.length; i++) {
            leads[i] = CALM * lead + spread * places[i];
            weights[i] = Math.exp(-places[i] * places[i] / 2);
        }

        return new Outlook(leads, shares(weights));
    }

    /** One lead a match may be played at, out of all those possible when the plain strengths are {@code lead} apart. */
    static double dayLead(double lead, RandomGenerator random) {
        return CALM * lead + Math.sqrt(DAY_VARIANCE) * random.nextGaussian();
    }

    /** The outlook once side A has won or lost one more game. */
    public Outlook after(boolean won) {
        var weights = new double[leads.length];
        for (int i = 0; i < leads.length; i++) {
            double chance = logistic(leads[i]);
            weights[i] = this.weights[i] * (won ? chance : 1 - chance);
        }

        return new Outlook(leads, shares(weights));
    }

    /** The chance of side A to win the next game when its heroes add {@code draft} more than those of side B. */
    public double game(double draft) {
        double chance = 0;
        for (int i = 0; i < leads.length; i++) {
            chance += weights[i] * logistic(leads[i] + draft);
        }

        return chance;
    }

    /** The chance of side A to win the match of which the score is {@code a} to {@code b}. */
    public double match(int bestOf, int a, int b, double draft) {
        return scores(bestOf, a, b, draft).stream().filter(score -> score.a > score.b)
                .mapToDouble(ScoreChance::chance).sum();
    }

    /**
     * The scores the match may end with from {@code a} to {@code b} on, from the clearest win of side A to that of side
     * B. {@code draft} counts for the next game only: the heroes of the games after it are not known.
     */
    public List<ScoreChance> scores(int bestOf, int a, int b, double draft) {
        int need = bestOf / 2 + 1;
        var won = new double[need];
        var lost = new double[need];
        for (int i = 0; i < leads.length; i++) {
            addEnds(won, lost, need, a, b, leads[i], draft, weights[i]);
        }

        var scores = new ArrayList<ScoreChance>();
        for (int other = b; other < need; other++) {
            scores.add(new ScoreChance(need, other, won[other]));
        }
        for (int other = need - 1; other >= a; other--) {
            scores.add(new ScoreChance(other, need, lost[other]));
        }
        return scores;
    }

    /** Walks every way the rest of the match may go for one lead, and adds each end to those of its score. */
    private static void addEnds(double[] won, double[] lost, int need, int a, int b, double lead, double draft,
            double weight) {
        var reached = new double[need + 1][need + 1];
        reached[a][b] = weight;
        for (int winsA = a; winsA < need; winsA++) {
            for (int winsB = b; winsB < need; winsB++) {
                double chance = logistic(winsA == a && winsB == b ? lead + draft : lead);
                reached[winsA + 1][winsB] += reached[winsA][winsB] * chance;
                reached[winsA][winsB + 1] += reached[winsA][winsB] * (1 - chance);
            }
        }

        for (int other = 0; other < need; other++) {
            won[other] += reached[need][other];
            lost[other] += reached[other][need];
        }
    }

    static double logistic(double value) {
        return 1 / (1 + Math.exp(-value));
    }

    private static double[] shares(double[] weights) {
        double all = IntStream.range(0, weights.length).mapToDouble(i -> weights[i]).sum();

        return IntStream.range(0, weights.length).mapToDouble(i -> weights[i] / all).toArray();
    }
}
