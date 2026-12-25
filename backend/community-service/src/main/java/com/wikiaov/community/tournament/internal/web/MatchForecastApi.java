package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.CompetitionForecasts;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.MatchAnswer;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

@Tag(name = "competitions")
public interface MatchForecastApi {
    @Operation(operationId = "matchForecastApi_competition", summary = "Tell who is likelier to win each match of a competition")
    ResponseEntity<CompetitionForecasts> competition(UUID id, @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "matchForecastApi_match", summary = "Tell what to expect of a match, before it and game by game")
    ResponseEntity<MatchAnswer> match(UUID id, String matchKey, @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);
}
