package com.wikiaov.community.tournament.internal.forecasts.domain;

import com.wikiaov.community.tournament.CompetitiveRegion;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * How strong every region, team and hero is after the games learnt so far, each with how sure that is. The chance to win
 * a game is the logistic function of the difference between the two sides. A game moves what is unsure more than what is
 * well known, and strengths turn unsure again with time, since rosters and patches change. The numbers below were tuned
 * on the games of 2019 to mid-2025 and checked on those after (ADR-077).
 */
final class Strengths {
    /** Takes the uncertainty of a difference into its chance, the usual approximation of a logistic by a normal. */
    private static final double LOGISTIC = Math.PI / 8;

    private static final Prior REGION = new Prior(2, 0.0006);
    private static final Prior TEAM = new Prior(0.9, 0.0014);
    private static final Prior HERO = new Prior(0.01, 0.000006);

    private final Map<@Nullable CompetitiveRegion, Strength> regions = new HashMap<>();
    private final Map<UUID, Strength> teams = new HashMap<>();
    private final Map<UUID, Strength> heroes = new HashMap<>();

    /**
     * How far side A stands above side B before a game of theirs, how unsure that is, and how many games each team was
     * seen in before.
     */
    record Meeting(
            double lead,
            double variance,
            int gamesA,
            int gamesB
    ) {
    }

    Meeting meeting(Contender a, Contender b, Instant at) {
        double lead = 0;
        double variance = 0;
        for (var pair : pairs(a, b, at)) {
            lead += pair.a.mean - pair.b.mean;
            variance += pair.a.variance + pair.b.variance;
        }

        return new Meeting(lead, variance, team(a, at).games, team(b, at).games);
    }

    /** The strengths of heroes, in their order; one never seen before counts as average. */
    List<HeroStrength> of(List<UUID> picked, Instant at) {
        return picked.stream().map(hero -> new HeroStrength(hero, hero(hero, at).mean)).toList();
    }

    /** Learns from a game known by its result alone. */
    void learn(Contender a, Contender b, Instant at, boolean won) {
        learn(a, b, List.of(), List.of(), at, won);
    }

    /**
     * Learns from a game. The heroes answer only for what the strength of the teams left open, so a hero strong teams
     * like does not look strong for that alone.
     */
    void learn(Contender a, Contender b, List<UUID> heroesA, List<UUID> heroesB, Instant at, boolean won) {
        var meeting = meeting(a, b, at);
        var drafted = heroPairs(heroesA, heroesB, at);
        double draftLead = drafted.stream().mapToDouble(seat -> seat.sign * seat.strength.mean).sum();
        double draftVariance = drafted.stream().mapToDouble(seat -> seat.strength.variance).sum();

        var lesson = Lesson.of(meeting.lead, meeting.variance, meeting.variance, won);
        for (var pair : pairs(a, b, at)) {
            pair.a.learn(lesson, 1);
            pair.b.learn(lesson, -1);
        }
        team(a, at).games++;
        team(b, at).games++;

        var draftLesson = Lesson.of(meeting.lead + draftLead, meeting.variance + draftVariance, draftVariance, won);
        drafted.forEach(seat -> seat.strength.learn(draftLesson, seat.sign));
    }

    /** The two teams, and their regions when they differ: teams of one region tell nothing about it. */
    private List<Pair> pairs(Contender a, Contender b, Instant at) {
        var teams = new Pair(team(a, at), team(b, at));
        if (a.region() == b.region()) {
            return List.of(teams);
        }

        return List.of(teams, new Pair(region(a, at), region(b, at)));
    }

    private List<Seat> heroPairs(List<UUID> heroesA, List<UUID> heroesB, Instant at) {
        var seats = new ArrayList<Seat>();
        heroesA.forEach(hero -> seats.add(new Seat(hero(hero, at), 1)));
        heroesB.forEach(hero -> seats.add(new Seat(hero(hero, at), -1)));

        return seats;
    }

    private Strength region(Contender side, Instant at) {
        return regions.computeIfAbsent(side.region(), region -> new Strength(REGION, at)).at(at);
    }

    private Strength team(Contender side, Instant at) {
        return teams.computeIfAbsent(side.teamId(), team -> new Strength(TEAM, at)).at(at);
    }

    private Strength hero(UUID hero, Instant at) {
        return heroes.computeIfAbsent(hero, unseen -> new Strength(HERO, at)).at(at);
    }

    /** How unsure a strength is before its first game, and how much of that comes back with each day without one. */
    private record Prior(
            double variance,
            double perDay
    ) {
    }

    private record Pair(
            Strength a,
            Strength b
    ) {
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
                variance = Math.min(prior.variance, variance + prior.perDay * days);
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
