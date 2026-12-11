package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.release.application.HeroReleaseView;
import com.wikiaov.hero.internal.release.application.HeroReleases;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ROOT)
public class HeroReleasePublicController implements HeroReleasePublicApi {
    private final HeroReleases releases;

    public HeroReleasePublicController(HeroReleases releases) {
        this.releases = releases;
    }

    @Override
    @GetMapping(path = "/hero-releases", version = "1")
    public HeroReleaseView.Heroes heroes(@RequestParam(defaultValue = "VN") String region,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return releases.publishedHeroes(region);
    }
}
