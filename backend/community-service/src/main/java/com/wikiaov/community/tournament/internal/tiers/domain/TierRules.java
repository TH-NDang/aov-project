package com.wikiaov.community.tournament.internal.tiers.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentTier;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.DraftRule;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The numbers tiers are worked out with (ADR-078): what each criterion and role can give, the least points of each tier,
 * how the parts are measured, and the {@code usual} an event is held against, read from the international events of the
 * last {@code yearsToday} years. {@code events} are those events, the newest first.
 */
public record TierRules(
        Map<TierCriterion, Integer> criteria,
        Map<EventRole, Integer> roles,
        Map<TournamentTier, Integer> floors,
        Measure measure,
        Usual usual,
        List<UUID> events
) {
    public TierRules {
        criteria = Map.copyOf(criteria);
        roles = Map.copyOf(roles);
        floors = Map.copyOf(floors);
        events = List.copyOf(events);
    }

    /**
     * How the parts are read. An international event is a main one with teams of {@code leastRegions} regions, none of
     * them more than half of the field. A team counts as one that plays abroad within {@code monthsAround} months of the
     * event: {@code takingPart} of its points for that, the rest for matches won, all of it from {@code winShare} on. A
     * league is a top one from {@code leastAbroad} such teams on. {@code leastPrize} is the share of today's prize that
     * gives nothing, {@code draftRule} what the rule on repeated picks is worth of the draft.
     */
    public record Measure(
            int yearsToday,
            int leastRegions,
            int monthsAround,
            double takingPart,
            double winShare,
            int leastAbroad,
            double leastPrize,
            double draftRule
    ) {
    }

    /** What the international events of today have: prize money, rule on repeated picks, bans of a side in a game. */
    public record Usual(
            @Nullable Long prizeUsd,
            DraftRule draftRule,
            int bans
    ) {
    }

    /** Whether both put a tournament in the same tier for the same reasons; the events they were read from may differ. */
    public boolean samePointsAs(TierRules other) {
        return new TierRules(criteria, roles, floors, measure, usual, other.events).equals(other);
    }
}
