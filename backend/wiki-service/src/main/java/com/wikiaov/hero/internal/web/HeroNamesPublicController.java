package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroNamesView;
import com.wikiaov.hero.internal.reference.application.HeroNames;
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
public class HeroNamesPublicController implements HeroNamesPublicApi {
    private final HeroNames names;

    public HeroNamesPublicController(HeroNames names) {
        this.names = names;
    }

    @Override
    @GetMapping(path = "/hero-names", version = "1")
    public HeroNamesView names(@RequestParam(defaultValue = "VN") String region, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return names.published(region);
    }
}
