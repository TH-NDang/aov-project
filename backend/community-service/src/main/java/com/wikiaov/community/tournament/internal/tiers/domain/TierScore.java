package com.wikiaov.community.tournament.internal.tiers.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.TournamentTier;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.DraftRule;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** The tier of a tournament with the points behind it: {@code points} of 100, and what was read for each part. */
public record TierScore(
        TournamentTier tier,
        double points,
        List<Part> parts,
        Facts facts
) {
    public TierScore {
        parts = List.copyOf(parts);
    }

    /** The points of one criterion; null when nothing is known of it yet, and then the others weigh more. */
    public record Part(
            TierCriterion criterion,
            @Nullable Double points,
            int most
    ) {
    }

    /**
     * What the points were read from. {@code abroad} is how many of the teams played at an international event within a
     * year; {@code usualPrizeUsd} is the prize money of today's international events. {@code bans} are those of a side
     * in a game. Of the {@code matches} planned {@code played} have a result, with {@code games} in all.
     */
    public record Facts(
            EventRole role,
            int teams,
            int abroad,
            @Nullable Long prizeUsd,
            @Nullable Long usualPrizeUsd,
            @Nullable DraftRule draftRule,
            @Nullable Integer bans,
            int games,
            int gamesWithVideo,
            @Nullable Integer year,
            boolean cancelled,
            int matches,
            int played
    ) {
    }
}
