package com.wikiaov.community.tournament.internal.forecasts.infrastructure;

import com.wikiaov.community.tournament.internal.forecasts.application.MatchForecasts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Works the forecasts out once after startup, since the first time opens every published game there is. */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "community.match-forecasts.prepare", havingValue = "true")
class ForecastWarmUp {
    private static final Logger LOG = LoggerFactory.getLogger(ForecastWarmUp.class);

    private final MatchForecasts forecasts;

    ForecastWarmUp(MatchForecasts forecasts) {
        this.forecasts = forecasts;
    }

    @Scheduled(initialDelayString = "${community.match-forecasts.initial-delay}")
    void prepare() {
        try {
            forecasts.prepare();
        } catch (RuntimeException failure) {
            // The first reader works them out instead.
            LOG.warn("Match forecasts were not prepared: {}", failure.getMessage());
        }
    }
}
