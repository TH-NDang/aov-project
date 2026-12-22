package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroKitsView;
import com.wikiaov.hero.internal.application.response.HeroRankingViews;
import com.wikiaov.hero.internal.application.response.HeroStatsView;
import com.wikiaov.hero.internal.application.response.HeroTraitsView;
import com.wikiaov.hero.internal.catalog.application.HeroKitIndex;
import com.wikiaov.hero.internal.catalog.application.HeroStatIndex;
import com.wikiaov.hero.internal.catalog.application.HeroTraitIndex;
import com.wikiaov.hero.internal.ranking.application.PublishedHeroRankings;
import com.wikiaov.hero.internal.ranking.application.PublishedRankingSeries;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ROOT)
public class HeroEvaluationPublicController implements HeroEvaluationPublicApi {
    private final PublishedHeroRankings rankings;
    private final PublishedRankingSeries series;
    private final HeroTraitIndex traits;
    private final HeroStatIndex stats;
    private final HeroKitIndex kits;

    public HeroEvaluationPublicController(PublishedHeroRankings rankings, PublishedRankingSeries series,
            HeroTraitIndex traits,
            HeroStatIndex stats, HeroKitIndex kits) {
        this.rankings = rankings;
        this.series = series;
        this.traits = traits;
        this.stats = stats;
        this.kits = kits;
    }

    @Override
    @GetMapping(path = "/heroes/{heroId}/ranking", version = "1")
    public HeroRankingViews.Published ranking(@PathVariable UUID heroId,
            @RequestParam(defaultValue = "VN") String region,
            @RequestParam(defaultValue = PublishedHeroRankings.DEFAULT_MODE) String mode, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region", "mode"));
        return rankings.published(heroId, region, mode);
    }

    @Override
    @GetMapping(path = "/hero-rankings", version = "1")
    public HeroRankingViews.PublishedBoard rankings(@RequestParam(defaultValue = "VN") String region,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return rankings.board(region, PublishedHeroRankings.DEFAULT_MODE);
    }

    @Override
    @GetMapping(path = "/hero-ranking-series", version = "1")
    public HeroRankingViews.PublishedSeries rankingSeries(@RequestParam(defaultValue = "VN") String region,
            @RequestParam(defaultValue = "16") int snapshots, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region", "snapshots"));
        return series.market(region, PublishedHeroRankings.DEFAULT_MODE, snapshots);
    }

    @Override
    @GetMapping(path = "/heroes/{heroId}/ranking/series", version = "1")
    public HeroRankingViews.HeroMarkets heroRankingSeries(@PathVariable UUID heroId,
            @RequestParam(defaultValue = "16") int snapshots, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("snapshots"));
        return series.hero(heroId, PublishedHeroRankings.DEFAULT_MODE, snapshots);
    }

    @Override
    @GetMapping(path = "/hero-traits", version = "1")
    public HeroTraitsView traits(@RequestParam(defaultValue = "VN") String region, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return traits.read(region);
    }

    @Override
    @GetMapping(path = "/hero-stats", version = "1")
    public HeroStatsView stats(@RequestParam(defaultValue = "VN") String region, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return stats.read(region);
    }

    @Override
    @GetMapping(path = "/hero-kits", version = "1")
    public HeroKitsView kits(@RequestParam(defaultValue = "VN") String region, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return kits.read(region);
    }
}
