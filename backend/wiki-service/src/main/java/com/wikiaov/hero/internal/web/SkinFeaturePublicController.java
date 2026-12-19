package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureView;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatures;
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
public class SkinFeaturePublicController implements SkinFeaturePublicApi {
    private final SkinFeatures features;

    public SkinFeaturePublicController(SkinFeatures features) {
        this.features = features;
    }

    @Override
    @GetMapping(path = "/heroes/{heroId}/skin-features", version = "1")
    public SkinFeatureView.Public read(@PathVariable UUID heroId, @RequestParam(defaultValue = "VN") String region,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return features.published(heroId, region);
    }
}
