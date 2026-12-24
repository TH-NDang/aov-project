package com.wikiaov.community.tournament.internal.forecasts.domain;

import com.wikiaov.community.tournament.CompetitiveRegion;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.random.RandomGenerator;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * How strong every region, team and hero is after the games learnt so far, each with how sure that is. The chance to win
 * a game is the logistic function of the difference between the two sides. A game moves what is unsure more than what is
 * well known, and strengths turn unsure again with time, since rosters and patches change. A team also has a form that
 * passes within weeks, its players bring their experience, and a hero the demand for it. The numbers below were tuned on
 * the games of 2019 to mid-2025 and checked on those after (ADR-077).
 */
final class Strengths {
    /** Takes the uncertainty of a difference into its chance, the usual approximation of a logistic by a normal. */
    private static final double LOGISTIC = Math.PI / 8;

    private static final Prior REGION = Prior.lasting(2, 0.0006);
    private static final Prior TEAM = Prior.lasting(0.9, 0.0014);
    private static final Prior FORM = Prior.passing(0.05, 30);
    private static final Prior HERO = Prior.lasting(0.01, 0.000006);
    /** What a unit of {@link Experience} and one of {@link Demand} are worth in strength. */
    private static final double EXPERIENCE = 0.25;
    private static final double DEMAND = 0.034;

    private final Map<@Nullable CompetitiveRegion, Strength> regions = new HashMap<>();
    private final Map<UUID, Strength> teams = new HashMap<>();
    private final Map<UUID, Strength> forms = new HashMap<>();
    private final Map<UUID, Strength> heroes = new HashMap<>();
    private final Demand demand = new Demand();

    /**
     * How far side A stands above side B before a game of theirs, how unsure that is, and how many games each team was
     * seen in before.
     */
    record Meeting(
            Lead lead,
            double variance,
            int gamesA,
            int gamesB
    ) {
    }

    Meeting meeting(Contender a, Contender b, Instant at) {
        var lead = new Lead(teams(a, b, at).lead() + regions(a, b, at).lead(), forms(a, b, at).lead(),
                EXPERIENCE * (a.experience() - b.experience()));
        double variance = pairs(a, b, at).stream().mapToDouble(Pair::variance).sum();

        return new Meeting(lead, variance, team(a, at).games, team(b, at).games);
    }

    /** What a strength may be: around {@code mean}, the further off the less likely. */
    record Power(
            double mean,
            double variance
    ) {
        double drawn(RandomGenerator random) {
            return mean + Math.sqrt(variance) * random.nextGaussian();
        }
    }

    /** What a team brings of its own, on top of the {@linkplain #power(CompetitiveRegion, Instant) region} it plays in. */
    Power power(Contender side, Instant at) {
        var team = team(side, at);
        var form = form(side, at);

        return new Power(team.mean + form.mean + EXPERIENCE * side.experience(), team.variance + form.variance);
    }

    /** What all teams of a region have in common. */
    Power power(@Nullable CompetitiveRegion region, Instant at) {
        var strength = region(region, at);

        return new Power(strength.mean, strength.variance);
    }

    /** The strengths of heroes, in their order; one never seen before has only the demand for it to go by. */
    List<HeroStrength> of(List<UUID> picked, Instant at) {
        return picked.stream().map(hero -> new HeroStrength(hero, strength(hero, at))).toList();
    }

    /** Learns from a game known by its result alone. */
    void learn(Contender a, Contender b, Instant at, boolean won) {
        learn(a, b, Draft.UNKNOWN, at, won);
    }

    /**
     * Learns from a game. The heroes answer only for what the strength of the teams left open, so a hero strong teams
     * like does not look strong for that alone.
     */
    void learn(Contender a, Contender b, Draft draft, Instant at, boolean won) {
        var meeting = meeting(a, b, at);
        double lead = meeting.lead.total();
        double draftLead = strength(draft.heroesA(), at) - strength(draft.heroesB(), at);
        var seats = seats(draft, at);
        double draftVariance = seats.stream().mapToDouble(seat -> seat.strength.variance).sum();

        var lesson = Lesson.of(lead, meeting.variance, meeting.variance, won);
        for (var pair : pairs(a, b, at)) {
            pair.a.learn(lesson, 1);
            pair.b.learn(lesson, -1);
        }
        team(a, at).games++;
        team(b, at).games++;

        var draftLesson = Lesson.of(lead + draftLead, meeting.variance + draftVariance, draftVariance, won);
        seats.forEach(seat -> seat.strength.learn(draftLesson, seat.sign));
        if (!seats.isEmpty()) {
            demand.learn(draft, at);
        }
    }

    /** What a game tells about: the teams, their form, and their regions when they differ. */
    private List<Pair> pairs(Contender a, Contender b, Instant at) {
        var pairs = Stream.of(teams(a, b, at), forms(a, b, at));

        // Teams of one region tell nothing about it.
        return (a.region() == b.region() ? pairs : Stream.concat(pairs, Stream.of(regions(a, b, at)))).toList();
    }

    private Pair teams(Contender a, Contender b, Instant at) {
        return new Pair(team(a, at), team(b, at));
    }

    private Pair forms(Contender a, Contender b, Instant at) {
        return new Pair(form(a, at), form(b, at));
    }

    private Pair regions(Contender a, Contender b, Instant at) {
        return new Pair(region(a.region(), at), region(b.region(), at));
    }

    private List<Seat> seats(Draft draft, Instant at) {
        var seats = new ArrayList<Seat>();
        draft.heroesA().forEach(hero -> seats.add(new Seat(hero(hero, at), 1)));
        draft.heroesB().forEach(hero -> seats.add(new Seat(hero(hero, at), -1)));

        return seats;
    }

    private double strength(List<UUID> picked, Instant at) {
        return picked.stream().mapToDouble(hero -> strength(hero, at)).sum();
    }

    private double strength(UUID hero, Instant at) {
        return hero(hero, at).mean + DEMAND * demand.of(hero, at);
    }

    private Strength region(@Nullable CompetitiveRegion region, Instant at) {
        return regions.computeIfAbsent(region, unseen -> new Strength(REGION, at)).at(at);
    }

    private Strength team(Contender side, Instant at) {
        return teams.computeIfAbsent(side.teamId(), team -> new Strength(TEAM, at)).at(at);
    }

    private Strength form(Contender side, Instant at) {
        return forms.computeIfAbsent(side.teamId(), team -> new Strength(FORM, at)).at(at);
    }

    private Strength hero(UUID hero, Instant at) {
        return heroes.computeIfAbsent(hero, unseen -> new Strength(HERO, at)).at(at);
    }

    /**
     * How unsure a strength is before its first game, and what days without one do to it: {@code perDay} of that comes
     * back with each, and what was learnt fades over {@code memory} days.
     */
    private record Prior(
            double variance,
            double perDay,
            double memory
    ) {
        static Prior lasting(double variance, double perDay) {
            return new Prior(variance, perDay, Double.POSITIVE_INFINITY);
        }

        static Prior passing(double variance, double memory) {
            return new Prior(variance, 0, memory);
        }
    }

    private record Pair(
            Strength a,
            Strength b
    ) {
        double lead() {
            return a.mean - b.mean;
        }

        double variance() {
            return a.variance + b.variance;
        }
    }

    private record Seat(
            Strength strength,
            int sign
    ) {
    }

    /** What one result says: how far it moves a strength, and how much surer it makes it, for each unit of variance. */
    private record Lesson(
            double push,
            double weight
    ) {
        /** {@code learning} is the part of the variance that belongs to the strengths the lesson is for. */
        static Lesson of(double lead, double variance, double learning, boolean won) {
            double chance = Outlook.logistic(lead / Math.sqrt(1 + LOGISTIC * (variance + Outlook.DAY_VARIANCE)));
            double spread = chance * (1 - chance);
            double damping = 1 + spread * learning;

            return new Lesson(((won ? 1 : 0) - chance) / damping, spread / damping);
        }
    }

    /** One strength: {@code mean} is 0 for an average one, and grows less sure up to what its prior allows. */
    private static final class Strength {
        private static final double DAY_SECONDS = Duration.ofDays(1).toSeconds();

        private final Prior prior;
        private double mean;
        private double variance;
        private Instant seen;
        private int games;

        Strength(Prior prior, Instant first) {
            this.prior = prior;
            this.variance = prior.variance;
            this.seen = first;
        }

        Strength at(Instant moment) {
            if (moment.isAfter(seen)) {
                double days = Duration.between(seen, moment).toSeconds() / DAY_SECONDS;
                double kept = Math.exp(-days / prior.memory);
                mean *= kept;
                variance = Math.min(prior.variance,
                        prior.variance - (prior.variance - variance) * kept * kept + prior.perDay * days);
                seen = moment;
            }

            return this;
        }

        void learn(Lesson lesson, int sign) {
            mean += sign * variance * lesson.push;
            variance *= 1 - variance * lesson.weight;
        }
    }
}
