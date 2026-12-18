package com.wikiaov.community.tournament.internal.registry.application;

import com.wikiaov.community.tournament.internal.registry.application.TeamRegistry.FormerLogos;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** What anyone may read about a team without signing in. */
@Service
public class PublicTeams {
    private final TeamRegistry teams;

    public PublicTeams(TeamRegistry teams) {
        this.teams = teams;
    }

    @Transactional(readOnly = true)
    public FormerLogos formerLogos(UUID id) {
        return teams.formerLogos(id);
    }
}
