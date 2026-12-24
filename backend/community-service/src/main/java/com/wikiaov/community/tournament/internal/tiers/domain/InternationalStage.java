package com.wikiaov.community.tournament.internal.tiers.domain;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The international events among those judged, and how every team did at them. */
final class InternationalStage {
    /** How far from an event an international one may be to speak for its teams, in months. */
    private static final int MONTHS = 12;
    /** What taking part is worth; the rest comes from the matches won, and half of them won is all of it. */
    private static final double TAKING_PART = 0.4;
    private static final double FULL_SHARE = 0.5;

    private final List<Visit> visits;

    InternationalStage(List<RatedEvent> events) {
        this.visits = events.stream().filter(RatedEvent::international).filter(event -> event.firstDay() != null)
                .map(Visit::of).toList();
    }

    /** One international event with the level each of its teams showed, from 0 to 1. */
    private record Visit(
            RatedEvent event,
            Map<UUID, Double> levels
    ) {
        static Visit of(RatedEvent event) {
            var played = new HashMap<UUID, Integer>();
            var won = new HashMap<UUID, Integer>();
            for (var match : event.played()) {
                for (var team : new UUID[] {match.teamAId(), match.teamBId()}) {
                    if (team != null) {
                        played.merge(team, 1, Integer::sum);
                    }
                }
                if (match.winner() != null) {
                    won.merge(match.winner(), 1, Integer::sum);
                }
            }

            var levels = new HashMap<UUID, Double>();
            for (var team : event.playing()) {
                double share = played.containsKey(team)
                        ? won.getOrDefault(team, 0) / (double) played.get(team)
                        : 0;
                levels.put(team, TAKING_PART + (1 - TAKING_PART) * Math.min(1, share / FULL_SHARE));
            }
            return new Visit(event, levels);
        }

        /** Whether less than a year lies between the two events, on either side. */
        boolean near(LocalDate first, LocalDate last) {
            return event.firstDay().isBefore(last.plusMonths(MONTHS))
                    && first.isBefore(event.lastDay().plusMonths(MONTHS));
        }
    }

    /** The best level a team showed at an international event around these days; absent when it went to none. */
    @Nullable
    Double level(UUID team, LocalDate first, LocalDate last) {
        return visits.stream().filter(visit -> visit.near(first, last)).map(visit -> visit.levels().get(team))
                .filter(level -> level != null).max(Double::compare).orElse(null);
    }

    boolean ownsCircuit(@Nullable UUID circuitPageId) {
        return circuitPageId != null
                && visits.stream().anyMatch(visit -> circuitPageId.equals(visit.event().circuitPageId()));
    }

    /** Those begun in the last {@code years} years; every one of them when none was. */
    List<RatedEvent> since(LocalDate today, int years) {
        var all = visits.stream().map(Visit::event).toList();
        var recent = all.stream().filter(event -> event.firstDay().isAfter(today.minusYears(years))).toList();

        return recent.isEmpty() ? all : recent;
    }
}
