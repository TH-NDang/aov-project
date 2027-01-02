package com.wikiaov.build.internal.web;

import com.wikiaov.build.internal.machine.application.MachineBuildViews;
import com.wikiaov.build.internal.machine.application.PublicMachineBuilds;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PublicResponses;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ROOT + "/machine-builds")
public class MachineBuildPublicController implements MachineBuildPublicApi {
    private final PublicMachineBuilds builds;

    public MachineBuildPublicController(PublicMachineBuilds builds) {
        this.builds = builds;
    }

    @Override
    @GetMapping(version = "1")
    public ResponseEntity<MachineBuildViews.HeroMachineBuilds> heroBuilds(@RequestParam String hero,
            @RequestParam String region, @RequestParam(required = false) @Nullable UUID seasonId,
            @RequestParam(required = false) @Nullable UUID patchVariantId, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("hero", "region", "seasonId", "patchVariantId"));
        return ResponseEntity.ok().cacheControl(PublicResponses.current())
                .body(builds.heroBuilds(hero, region, seasonId, patchVariantId));
    }
}
