package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.gallery.application.HeroArtStates;
import com.wikiaov.hero.internal.gallery.application.HeroArtStatesView;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ROOT)
public class HeroArtStatePublicController implements HeroArtStatePublicApi {
    private final HeroArtStates states;

    public HeroArtStatePublicController(HeroArtStates states) {
        this.states = states;
    }

    @Override
    @GetMapping(path = "/hero-art-states", version = "1")
    public HeroArtStatesView list(HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return states.published();
    }
}
