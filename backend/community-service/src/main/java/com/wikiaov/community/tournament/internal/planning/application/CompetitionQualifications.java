package com.wikiaov.community.tournament.internal.planning.application;

import com.wikiaov.community.tournament.CompetitionCircuits;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Tournament;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan;
import com.wikiaov.community.tournament.internal.planning.domain.QualificationLinks;
import com.wikiaov.community.tournament.internal.planning.domain.QualificationLinks.Competition;
import com.wikiaov.community.tournament.internal.planning.domain.QualificationLinks.Onward;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.TournamentRepository;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Ties a competition to the competitions whose places fill its berths and to those that take teams from its places.
 * Runs inside the transaction of the facade that calls it.
 */
@Component
public class CompetitionQualifications {
    private final CompetitionPlanRepository plans;
    private final TournamentRepository tournaments;
    private final CompetitionCircuits circuits;
    private final JsonMapper json;

    public CompetitionQualifications(CompetitionPlanRepository plans, TournamentRepository tournaments,
            CompetitionCircuits circuits, JsonMapper json) {
        this.plans = plans;
        this.tournaments = tournaments;
        this.circuits = circuits;
        this.json = json;
    }

    /**
     * Each competition the plan's berths and entrants name exists, is not in the trash and is not competition
     * {@code id} itself.
     */
    public void requireSources(UUID id, CompetitionPlan plan) {
        for (var sourceId : QualificationLinks.sourceIds(plan)) {
            if (sourceId.equals(id)) {
                throw TournamentErrors.invalid("A competition cannot send teams to itself.");
            }
            var row = tournaments.findById(sourceId).orElse(null);
            if (row == null || row.getDeletedAt() != null) {
                throw TournamentErrors.invalid("A berth or an entrant names a tournament that does not exist.");
            }
        }
    }

    /**
     * The links of competition {@code id}, whose plan is {@code plan}: as readers see them when {@code published} asks
     * for it, where only published competitions take teams on, as editors see them otherwise.
     */
    public QualificationLinks of(UUID id, CompetitionPlan plan, boolean published) {
        var sourceIds = QualificationLinks.sourceIds(plan);
        var onwardRows = plans.onward(id, published);
        if (sourceIds.isEmpty() && onwardRows.isEmpty()) {
            return QualificationLinks.NONE;
        }

        var sourceRows = sourceIds.isEmpty()
                ? List.<CompetitionPlanRepository.SourceRow>of()
                : plans.sources(sourceIds, published);
        var named = new HashSet<>(sourceIds);
        var targetPlans = new LinkedHashMap<UUID, CompetitionPlan>();
        var shown = new HashSet<UUID>();
        var circuitOf = new HashMap<UUID, UUID>();
        for (var row : sourceRows) {
            if (row.getPublishedAt() != null) {
                shown.add(row.getId());
            }
            var circuit = uuid(row.getCircuitPageId());
            if (circuit != null) {
                circuitOf.put(row.getId(), circuit);
            }
        }
        for (var row : onwardRows) {
            var target = json.readValue(row.getPlan(), CompetitionPlan.class);
            targetPlans.put(row.getId(), target);
            named.add(row.getId());
            if (row.getPublishedAt() != null) {
                shown.add(row.getId());
            }
            if (target.circuitPageId() != null) {
                circuitOf.put(row.getId(), target.circuitPageId());
            }
        }

        var details = new HashMap<UUID, Tournament>();
        tournaments.findAllById(named).forEach(row -> {
            if (row.getDeletedAt() == null) {
                details.put(row.getId(), row.getContent());
            }
        });
        var circuitPages = circuits.published(new HashSet<>(circuitOf.values()));

        var sources = new LinkedHashMap<UUID, Competition>();
        for (var sourceId : sourceIds) {
            var competition = competition(sourceId, details, shown, circuitOf, circuitPages);
            if (competition != null) {
                sources.put(sourceId, competition);
            }
        }
        var onward = new ArrayList<Onward>();
        targetPlans.forEach((targetId, target) -> {
            var competition = competition(targetId, details, shown, circuitOf, circuitPages);
            var taken = competition == null ? null : QualificationLinks.onward(id, competition, target);
            if (taken != null) {
                onward.add(taken);
            }
        });
        return new QualificationLinks(sources, QualificationLinks.ordered(onward));
    }

    private static @Nullable Competition competition(UUID id, Map<UUID, Tournament> details, Set<UUID> shown,
            Map<UUID, UUID> circuitOf,
            Map<UUID, CompetitionCircuits.Circuit> circuitPages) {
        var tournament = details.get(id);
        if (tournament == null) {
            return null;
        }

        var circuitId = circuitOf.get(id);
        return new Competition(id, tournament.name(), tournament.startsOn(), tournament.endsOn(),
                shown.contains(id), circuitId == null ? null : circuitPages.get(circuitId));
    }

    private static @Nullable UUID uuid(@Nullable String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException error) {
            return null;
        }
    }
}
