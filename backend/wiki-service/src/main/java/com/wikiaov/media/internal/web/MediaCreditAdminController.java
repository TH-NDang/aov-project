package com.wikiaov.media.internal.web;

import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.internal.application.response.MediaCreditResult;
import com.wikiaov.media.internal.application.response.MediaTypeCounts;
import com.wikiaov.media.internal.application.response.RecordedMediaSource;
import com.wikiaov.media.internal.provenance.application.CreditMediaAssets;
import com.wikiaov.media.internal.query.application.MediaAssetQueries;
import com.wikiaov.media.internal.web.request.CreditImagesRequest;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/media")
class MediaCreditAdminController implements MediaCreditAdminApi {
    private final MediaAssetQueries queries;
    private final CreditMediaAssets creditMediaAssets;

    MediaCreditAdminController(MediaAssetQueries queries, CreditMediaAssets creditMediaAssets) {
        this.queries = queries;
        this.creditMediaAssets = creditMediaAssets;
    }

    @Override
    @GetMapping(path = "/asset-counts", version = "1")
    public MediaTypeCounts counts(HttpServletRequest http) {
        QueryParameters.requireOnly(http, Set.of());
        return queries.countsByType();
    }

    @Override
    @GetMapping(path = "/recorded-sources", version = "1")
    public List<RecordedMediaSource> recordedSources(HttpServletRequest http,
            @RequestParam(required = false) @Nullable MediaSemanticType semanticType,
            @RequestParam(defaultValue = "5") int size) {
        QueryParameters.requireOnly(http, Set.of("semanticType", "size"));
        return queries.recordedSources(semanticType, size);
    }

    @Override
    @PostMapping(path = "/credits", version = "1")
    public MediaCreditResult credit(@RequestBody CreditImagesRequest request) {
        return creditMediaAssets.execute(request.toImages(), request.source().toInput());
    }
}
