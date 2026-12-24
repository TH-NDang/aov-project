package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.util.UUID;

/** How likely a team still in a competition is to win it, and to play its final. */
public record TitleChance(
        UUID teamId,
        double title,
        double finalist
) {
}
