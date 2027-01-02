package com.wikiaov.patch.internal.web;

import com.wikiaov.patch.internal.application.response.ReaderRegionView;
import com.wikiaov.patch.internal.reader.application.ReaderRegions;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Set;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ROOT + "/reader-region")
public class ReaderRegionController implements ReaderRegionApi {
    /** One reader's answer: their browser keeps it for the pages they open next, a shared cache never does. */
    private static final CacheControl OWN = CacheControl.maxAge(Duration.ofHours(6)).cachePrivate();

    private final ReaderRegions regions;

    public ReaderRegionController(ReaderRegions regions) {
        this.regions = regions;
    }

    @Override
    @GetMapping(version = "1")
    public ResponseEntity<ReaderRegionView> select(HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return ResponseEntity.ok().cacheControl(OWN).body(regions.at(request.getRemoteAddr()));
    }
}
