package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.slug.application.HeroSlugs;
import com.wikiaov.hero.internal.slug.application.SetSlugCommand;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/heroes/{heroId}/slugs")
public class HeroSlugsController implements HeroSlugsApi {
    private final HeroSlugs slugs;

    public HeroSlugsController(HeroSlugs slugs) {
        this.slugs = slugs;
    }

    @Override
    @GetMapping(version = "1")
    public PublicSlugs.View read(@PathVariable UUID heroId, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return slugs.view(heroId);
    }

    @Override
    @PutMapping(path = "/{locale}", version = "1")
    public PublicSlugs.View change(@PathVariable UUID heroId, @PathVariable String locale,
            @RequestBody SetSlugCommand body) {
        return slugs.change(heroId, locale, body);
    }
}
