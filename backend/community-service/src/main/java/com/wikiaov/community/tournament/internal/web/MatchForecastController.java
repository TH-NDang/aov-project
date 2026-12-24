package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.QueryParameters;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.CompetitionForecasts;
import com.wikiaov.community.tournament.internal.forecasts.application.ForecastViews.MatchAnswer;
import com.wikiaov.community.tournament.internal.forecasts.application.MatchForecasts;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;

@RestController
@RequestMapping(path = ApiPaths.ROOT + "/competitions")
public class MatchForecastController implements MatchForecastApi {
    /** Part of every tag: a release that answers in another shape must not leave browsers with the old one. */
    private static final String COMPETITION_SHAPE = "forecasts-1";
    private static final String MATCH_SHAPE = "forecast-1";

    private final MatchForecasts forecasts;

    public MatchForecastController(MatchForecasts forecasts) {
        this.forecasts = forecasts;
    }

    @Override
    @GetMapping(path = "/{id}/forecasts", version = "1")
    public ResponseEntity<CompetitionForecasts> competition(@PathVariable UUID id, HttpServletRequest request,
            WebRequest web) {
        QueryParameters.requireOnly(request, Set.of());
        var answered = forecasts.of(id);

        return TaggedAnswers.answer(web, COMPETITION_SHAPE + "-" + answered.revision(), answered::answer);
    }

    @Override
    @GetMapping(path = "/{id}/matches/{matchKey}/forecast", version = "1")
    public ResponseEntity<MatchAnswer> match(@PathVariable UUID id, @PathVariable String matchKey,
            HttpServletRequest request, WebRequest web) {
        QueryParameters.requireOnly(request, Set.of());
        var answered = forecasts.of(id, matchKey);

        return TaggedAnswers.live(web, MATCH_SHAPE + "-" + answered.revision(), answered::answer);
    }
}
