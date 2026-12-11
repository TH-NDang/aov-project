package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ImportReleasesCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ReviewReleaseCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.SaveReleaseCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseView;
import com.wikiaov.hero.internal.release.application.HeroReleases;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HeroReleaseController implements HeroReleaseApi {
    private static final String HERO_RELEASES = ApiPaths.ADMIN + "/heroes/{heroId}/releases";
    private static final String MARKET_RELEASES = ApiPaths.ADMIN + "/hero-releases";

    private final HeroReleases releases;

    public HeroReleaseController(HeroReleases releases) {
        this.releases = releases;
    }

    @Override
    @GetMapping(path = HERO_RELEASES, version = "1")
    public HeroReleaseView.Admin read(@PathVariable UUID heroId, @RequestParam(defaultValue = "VN") String region,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return releases.admin(heroId, region);
    }

    @Override
    @GetMapping(path = MARKET_RELEASES, version = "1")
    public HeroReleaseView.Market market(@RequestParam(defaultValue = "VN") String region,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return releases.market(region);
    }

    @Override
    @PutMapping(path = HERO_RELEASES + "/hero", version = "1")
    public HeroReleaseView.Item saveHero(@PathVariable UUID heroId, @RequestParam(defaultValue = "VN") String region,
            @RequestBody SaveReleaseCommand body, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return releases.save(heroId, null, region, body);
    }

    @Override
    @PutMapping(path = HERO_RELEASES + "/skins/{skinKey}", version = "1")
    public HeroReleaseView.Item saveSkin(@PathVariable UUID heroId, @PathVariable String skinKey,
            @RequestParam(defaultValue = "VN") String region, @RequestBody SaveReleaseCommand body,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return releases.save(heroId, skinKey, region, body);
    }

    @Override
    @PutMapping(path = HERO_RELEASES + "/hero/review", version = "1")
    public HeroReleaseView.Item reviewHero(@PathVariable UUID heroId, @RequestParam(defaultValue = "VN") String region,
            @RequestBody ReviewReleaseCommand body, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return releases.review(heroId, null, region, body);
    }

    @Override
    @PutMapping(path = HERO_RELEASES + "/skins/{skinKey}/review", version = "1")
    public HeroReleaseView.Item reviewSkin(@PathVariable UUID heroId, @PathVariable String skinKey,
            @RequestParam(defaultValue = "VN") String region, @RequestBody ReviewReleaseCommand body,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return releases.review(heroId, skinKey, region, body);
    }

    @Override
    @DeleteMapping(path = HERO_RELEASES + "/hero", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeHero(@PathVariable UUID heroId, @RequestParam(defaultValue = "VN") String region,
            @RequestParam long expectedVersion, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region", "expectedVersion"));
        releases.remove(heroId, null, region, expectedVersion);
    }

    @Override
    @DeleteMapping(path = HERO_RELEASES + "/skins/{skinKey}", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeSkin(@PathVariable UUID heroId, @PathVariable String skinKey,
            @RequestParam(defaultValue = "VN") String region, @RequestParam long expectedVersion,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region", "expectedVersion"));
        releases.remove(heroId, skinKey, region, expectedVersion);
    }

    @Override
    @PostMapping(path = MARKET_RELEASES + "/import", version = "1")
    public HeroReleaseView.ImportResult importReleases(@RequestParam(defaultValue = "VN") String region,
            @RequestBody ImportReleasesCommand body, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return releases.importReleases(region, body);
    }
}
