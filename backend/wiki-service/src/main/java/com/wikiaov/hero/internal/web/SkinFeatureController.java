package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.ImportFeaturesCommand;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.SaveFeaturesCommand;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureView;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatures;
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
public class SkinFeatureController implements SkinFeatureApi {
    private static final String HERO_FEATURES = ApiPaths.ADMIN + "/heroes/{heroId}/skin-features";
    private static final String MARKET_FEATURES = ApiPaths.ADMIN + "/skin-features";

    private final SkinFeatures features;

    public SkinFeatureController(SkinFeatures features) {
        this.features = features;
    }

    @Override
    @GetMapping(path = HERO_FEATURES, version = "1")
    public SkinFeatureView.Admin read(@PathVariable UUID heroId, @RequestParam(defaultValue = "VN") String region,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return features.admin(heroId, region);
    }

    @Override
    @PutMapping(path = HERO_FEATURES + "/{skinKey}", version = "1")
    public SkinFeatureView.Item save(@PathVariable UUID heroId, @PathVariable String skinKey,
            @RequestParam(defaultValue = "VN") String region, @RequestBody SaveFeaturesCommand body,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return features.save(heroId, skinKey, region, body);
    }

    @Override
    @DeleteMapping(path = HERO_FEATURES + "/{skinKey}", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable UUID heroId, @PathVariable String skinKey,
            @RequestParam(defaultValue = "VN") String region, @RequestParam long expectedVersion,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region", "expectedVersion"));
        features.remove(heroId, skinKey, region, expectedVersion);
    }

    @Override
    @PostMapping(path = MARKET_FEATURES + "/import", version = "1")
    public SkinFeatureView.ImportResult importFeatures(@RequestParam(defaultValue = "VN") String region,
            @RequestBody ImportFeaturesCommand body, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return features.importFeatures(region, body);
    }
}
