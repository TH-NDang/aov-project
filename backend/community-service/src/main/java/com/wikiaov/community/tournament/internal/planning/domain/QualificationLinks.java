package com.wikiaov.community.tournament.internal.planning.domain;

import com.wikiaov.community.tournament.CompetitionCircuits;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Berth;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Entry;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * How a competition is tied to others by places: the competitions its berths and entrants came from, by id, and the
 * competitions that take teams from its own places. Read whenever the competition is read, so a source renamed or a
 * later competition published shows without publishing this one again.
 */
public record QualificationLinks(
        Map<UUID, Competition> sources,
        List<Onward> onward
) {
    public static final QualificationLinks NONE = new QualificationLinks(Map.of(), List.of());

    public QualificationLinks {
        sources = sources == null ? Map.of() : Map.copyOf(sources);
        onward = onward == null ? List.of() : List.copyOf(onward);
    }

    /**
     * A competition a link names: its name and days, whether readers can open its page, and its circuit while the
     * circuit's page is published.
     */
    public record Competition(
            UUID id,
            String name,
            @Nullable LocalDate startsOn,
            @Nullable LocalDate endsOn,
            boolean published,
            CompetitionCircuits.@Nullable Circuit circuit
    ) {
    }

    /**
     * A competition that takes teams from the places of this one: its berths for them, the names of its stages they
     * start in, by code, and the teams it took with the place each came with.
     */
    public record Onward(
            Competition competition,
            List<Berth> berths,
            Map<String, String> stages,
            List<Seat> teams
    ) {
        public Onward {
            berths = List.copyOf(berths);
            stages = Map.copyOf(stages);
            teams = List.copyOf(teams);
        }
    }

    /** A team another competition took, and the place of this competition it came with. */
    public record Seat(
            UUID teamId,
            int place,
            @Nullable Integer placeTo
    ) {
    }

    /** The competitions the plan's berths and entrants name, in the order they are first named. */
    public static List<UUID> sourceIds(CompetitionPlan plan) {
        var ids = new LinkedHashSet<UUID>();
        plan.berths().forEach(berth -> ids.add(berth.tournamentId()));
        plan.entrants().stream().map(Entry::source).filter(Objects::nonNull)
                .forEach(source -> ids.add(source.tournamentId()));
        return List.copyOf(ids);
    }

    /**
     * What {@code target} takes from the places of competition {@code id}: its berths for them and the teams that
     * play it with a place of {@code id}. Absent when it takes nothing.
     */
    public static @Nullable Onward onward(UUID id, Competition target, CompetitionPlan plan) {
        var berths = plan.berths().stream().filter(berth -> id.equals(berth.tournamentId()))
                .sorted(Comparator.comparingInt(Berth::place)).toList();
        var teams = plan.entrants().stream()
                .filter(entry -> entry.plays() && entry.source() != null && id.equals(entry.source().tournamentId()))
                .map(entry -> new Seat(entry.teamId(), entry.source().place(), entry.source().placeTo()))
                .sorted(Comparator.comparingInt(Seat::place)).toList();
        if (berths.isEmpty() && teams.isEmpty()) {
            return null;
        }

        var stages = new LinkedHashMap<String, String>();
        berths.stream().map(Berth::stageCode).filter(Objects::nonNull).distinct()
                .forEach(code -> plan.stages().stream().filter(stage -> stage.code().equals(code)).findFirst()
                        .ifPresent(stage -> stages.put(code, stage.name())));
        return new Onward(target, berths, stages, teams);
    }

    /** The competitions that take teams on, the earliest first; one without days comes last. */
    public static List<Onward> ordered(List<Onward> onward) {
        return onward.stream().sorted(Comparator
                .comparing((Onward value) -> value.competition().startsOn(),
                        Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(value -> value.competition().name(), Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(value -> value.competition().id()))
                .toList();
    }
}
