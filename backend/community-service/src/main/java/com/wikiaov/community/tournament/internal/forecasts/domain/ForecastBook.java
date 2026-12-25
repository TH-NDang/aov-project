package com.wikiaov.community.tournament.internal.forecasts.domain;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * All that is forecast: every match in the order they are played, and by competition the teams that may still win it,
 * the likeliest first. Only a competition whose bracket is drawn has those.
 */
public record ForecastBook(
        List<Forecast> matches,
        Map<UUID, List<TitleChance>> titles
) {
}
