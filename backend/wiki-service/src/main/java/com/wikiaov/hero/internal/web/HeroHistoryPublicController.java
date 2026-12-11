package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.history.application.HeroHistory;
import com.wikiaov.hero.internal.history.application.HeroHistoryView;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.PublicResponses;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ROOT)
public class HeroHistoryPublicController implements HeroHistoryPublicApi {
    private final HeroHistory history;

    public HeroHistoryPublicController(HeroHistory history) {
        this.history = history;
    }

    @Override
    @GetMapping(path = "/heroes/{heroId}/history", version = "1")
    public ResponseEntity<HeroHistoryView.Public> read(@PathVariable UUID heroId,
            @RequestParam(defaultValue = CatalogLocales.DEFAULT) String locale,
            @RequestParam(defaultValue = "VN") String region, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("locale", "region"));
        return ResponseEntity.ok().cacheControl(PublicResponses.current())
                .body(history.published(heroId, locale, region));
    }
}
