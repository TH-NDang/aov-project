package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroSearchIndexView;
import com.wikiaov.hero.internal.catalog.application.PublicCatalogCache;
import com.wikiaov.hero.internal.search.application.HeroSearchIndex;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.PublicResponses;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.ServletWebRequest;
import tools.jackson.databind.json.JsonMapper;

@RestController
public class HeroSearchIndexController implements HeroSearchIndexApi {
    private final HeroSearchIndex index;
    private final PublicCatalogCache catalogs;
    private final JsonMapper json;

    public HeroSearchIndexController(HeroSearchIndex index, PublicCatalogCache catalogs, JsonMapper json) {
        this.index = index;
        this.catalogs = catalogs;
        this.json = json;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/hero-search-index", version = "1")
    public ResponseEntity<HeroSearchIndexView> read(@RequestParam(defaultValue = "VN") String region,
            @RequestParam(defaultValue = CatalogLocales.DEFAULT) String locale, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region", "locale"));
        var body = catalogs.current("hero-search-index", region, locale, HeroSearchIndexView.class,
                () -> index.read(region, locale));
        return PublicResponses.current(body, new ServletWebRequest(request), json);
    }
}
