package com.wikiaov.community.tournament.internal.planning.application;

import com.wikiaov.community.tournament.CompetitionFollowTargets;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.PlayerRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRepository;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Published competitions, teams and players as a list of follows names them. */
@Component
class FollowTargetCatalog implements CompetitionFollowTargets {
    private final CompetitionPlanRepository plans;
    private final TeamRepository teams;
    private final PlayerRepository players;

    FollowTargetCatalog(CompetitionPlanRepository plans, TeamRepository teams, PlayerRepository players) {
        this.plans = plans;
        this.teams = teams;
        this.players = players;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Target> read(Kind kind, Collection<UUID> ids) {
        var found = new LinkedHashMap<UUID, Target>();
        if (ids.isEmpty()) {
            return found;
        }

        switch (kind) {
            case COMPETITION -> plans.findAllById(ids).forEach(row -> {
                if (row.getPublishedAt() != null && row.getPublishedSnapshot() != null) {
                    var tournament = row.getPublishedSnapshot().tournament();
                    found.put(row.getId(), new Target(row.getId(), tournament.name(), tournament.logoUrl()));
                }
            });
            case TEAM -> teams.findAllById(ids).forEach(row -> {
                if (row.getDeletedAt() == null) {
                    found.put(row.getId(), new Target(row.getId(), row.getContent().name(),
                            row.getContent().logoUrl()));
                }
            });
            case PLAYER -> players.findAllById(ids).forEach(row -> {
                if (row.getDeletedAt() == null) {
                    found.put(row.getId(), new Target(row.getId(), row.getContent().nickname(), null));
                }
            });
        }
        return found;
    }
}
