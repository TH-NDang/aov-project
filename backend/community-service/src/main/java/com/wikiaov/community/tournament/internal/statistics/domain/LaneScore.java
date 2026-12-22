package com.wikiaov.community.tournament.internal.statistics.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import java.util.UUID;

/**
 * What a player's published games in one lane add up to; {@code games} are those whose kills, deaths and assists were
 * all read.
 */
public record LaneScore(
        UUID playerId,
        Lane lane,
        int games,
        int kills,
        int deaths,
        int assists
) {
}
