package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroKitsView;
import com.wikiaov.hero.internal.application.response.HeroRankingViews;
import com.wikiaov.hero.internal.application.response.HeroStatsView;
import com.wikiaov.hero.internal.application.response.HeroTraitsView;
import com.wikiaov.hero.internal.ranking.application.PublishedRankingSeries;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;

@Tag(name = "hero")
public interface HeroEvaluationPublicApi {
    @Operation(operationId = "heroEvaluationPublicApi_ranking", summary = "Read a hero's ranked figures", description = "The hero in the latest confirmed snapshot of the game's ranking boards for a market and mode (ADR-025, ADR-029): tier, win, pick and ban rates and per-match figures with their rank among the snapshot's heroes. Values waiting for review are null. Both parts are null when no snapshot is confirmed; the entry is null when the snapshot lacks the hero.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroRankingViews.Published ranking(@Parameter(description = "Hero or hero form identifier.") UUID heroId,
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(description = "Mode code, default RANKED_ELITE.") String mode,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroEvaluationPublicApi_rankings", summary = "Read every hero's ranked rates", description = "The latest confirmed snapshot of the game's ranking boards for a market in the RANKED_ELITE mode (ADR-025, ADR-029), the same snapshot the single-hero read shows: tier, win, pick and ban rates of every hero or form that read gives an entry, in the order of the game's rates board. Values waiting for review are null. The snapshot is null and the entries empty when no snapshot is confirmed. Not paged: one entry per hero of the game at most.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroRankingViews.PublishedBoard rankings(@Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroEvaluationPublicApi_rankingSeries", summary = "Read a market's ranked figures over time", description = "The latest confirmed snapshots of the game's ranking boards for a market in the RANKED_ELITE mode, oldest first (ADR-068), and every hero or form they list, in the order of the hero codes. Each value list of a hero has one place per snapshot, in the same order: tier, win, pick and ban rates, and the averages per match. A place is null when the snapshot lacks the hero or the value waits for review. The markets that have confirmed snapshots are named whatever market is asked for. Not paged: one entry per hero of the game at most.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroRankingViews.PublishedSeries rankingSeries(@Parameter(description = "Market code, default VN.") String region,
            @Parameter(description = "How many of the latest snapshots, from 1 to 52; default 16.") @Min(1) @Max(PublishedRankingSeries.MAX_SNAPSHOTS) int snapshots,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroEvaluationPublicApi_heroRankingSeries", summary = "Read a hero's ranked figures over time", description = "One hero or form in the confirmed snapshots of the game's ranking boards in the RANKED_ELITE mode (ADR-068), in every market that lists it: the market's snapshots, oldest first, and the hero's values with one place per snapshot, as the market's series gives them. No markets when no confirmed snapshot lists the hero.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroRankingViews.HeroMarkets heroRankingSeries(
            @Parameter(description = "Hero or hero form identifier.") UUID heroId,
            @Parameter(description = "How many of each market's latest snapshots, from 1 to 52; default 16.") @Min(1) @Max(PublishedRankingSeries.MAX_SNAPSHOTS) int snapshots,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroEvaluationPublicApi_traits", summary = "List heroes by trait", description = "For every trait code (ADR-029), the heroes and forms readers see with it in a market today, as {id, code}. Heroes that hold forms are not listed; their forms are.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroTraitsView traits(@Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroEvaluationPublicApi_stats", summary = "List every hero's combat stats", description = "The level 1 combat stats of every hero and form readers see in a market today, from the same published revisions the hero list shows, so a reader can see where one hero stands among the others: each stat as {statKey, baseValue, percentValue, growthPerLevel, unit}, as the hero detail gives them. Heroes that hold forms are not listed; their forms are. Not paged: one entry per hero of the game at most.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroStatsView stats(@Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroEvaluationPublicApi_kits", summary = "List what every hero's kit deals", description = "For every hero and form readers see in a market today (ADR-054): its roles, the skills that grow with attack damage or ability power, read from the skill text, and the skills that deal physical, magic or true damage, read from the game's own damage tags or, for a skill the game tagged with no damage type, from its text. Each list holds skill keys. A hero that holds forms is listed with what any of its forms does, next to its forms. The places where builds are entered use it to warn about items that do not suit the hero. Not paged: one entry per hero of the game at most.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroKitsView kits(@Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);
}
