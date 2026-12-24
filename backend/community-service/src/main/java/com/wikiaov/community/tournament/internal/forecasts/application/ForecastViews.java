package com.wikiaov.community.tournament.internal.forecasts.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.tournament.internal.forecasts.domain.Certainty;
import com.wikiaov.community.tournament.internal.forecasts.domain.Lead.Factor;
import com.wikiaov.community.tournament.internal.forecasts.domain.Outlook.ScoreChance;
import com.wikiaov.community.tournament.internal.forecasts.domain.TitleChance;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The public answers about what to expect of a match (ADR-077). A chance is a number from 0 to 1, and always that of
 * team A, the one the match names first; team B has the rest.
 */
public final class ForecastViews {
    private ForecastViews() {
    }

    /** How many decided matches the forecast made before them named the winner of. */
    public record TrackRecord(
            int right,
            int total
    ) {
    }

    /** How often forecasts as sure as this were right in the last year: those from {@code from} up to the next level. */
    public record CertaintyRecord(
            Certainty certainty,
            double from,
            int right,
            int total
    ) {
    }

    /**
     * The forecasts of a competition's matches. {@code recent} is the record over every competition in the last year,
     * which says more than that of one competition. {@code titles} are the teams that may still win the competition, the
     * likeliest first; empty until its bracket is drawn, and once it is won. {@code certainties} go from the least sure
     * level to the surest.
     */
    public record CompetitionForecasts(
            TrackRecord record,
            TrackRecord recent,
            List<CertaintyRecord> certainties,
            List<MatchChance> matches,
            List<TitleChance> titles
    ) {
    }

    /**
     * The chance of a match before it began; {@code now} is the chance as it stands while the match is being played.
     * {@code fewGames} warns that one of the teams was hardly seen before.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record MatchChance(
            String key,
            UUID teamAId,
            UUID teamBId,
            double chance,
            @Nullable Double now,
            boolean fewGames
    ) {
    }

    /** The forecast of one match, absent when there is none: a team is unknown or new, or the match may end level. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record MatchAnswer(
            TrackRecord record,
            TrackRecord recent,
            List<CertaintyRecord> certainties,
            @Nullable MatchForecast forecast
    ) {
    }

    /**
     * What was to be expected before the match and which factors made it so, what is to be expected now while it is being
     * played, and how each game changed that. A factor that says nothing about the match is left out. The next game of an
     * open match stands last in {@code games}, without an id until it is recorded.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record MatchForecast(
            String key,
            UUID teamAId,
            UUID teamBId,
            int gamesA,
            int gamesB,
            boolean fewGames,
            Expected before,
            List<FactorPush> factors,
            @Nullable Expected now,
            List<GameForecast> games,
            @Nullable UUID winnerId
    ) {
    }

    /** How much a factor moves the chance of team A to win the match; below 0 it speaks for team B. */
    public record FactorPush(
            Factor factor,
            double push
    ) {
    }

    /** The chance to win the match, and that of every score it may still end with. */
    public record Expected(
            double chance,
            List<ScoreChance> scores
    ) {
    }

    /**
     * A game at the score it began at: the chance to win it before its draft, and with the heroes picked once the draft
     * is done. {@code match} is the chance to win the match before the game.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record GameForecast(
            @Nullable UUID id,
            int number,
            int scoreA,
            int scoreB,
            double match,
            double chance,
            @Nullable Double drafted,
            List<HeroPush> heroesA,
            List<HeroPush> heroesB,
            @Nullable UUID winnerId
    ) {
    }

    /** How much a hero moves the chance of its own team in the game, such as 0.03 for three points in a hundred. */
    public record HeroPush(
            UUID heroId,
            double push
    ) {
    }
}
