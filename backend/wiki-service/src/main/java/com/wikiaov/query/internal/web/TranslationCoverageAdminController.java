package com.wikiaov.query.internal.web;

import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import com.wikiaov.query.internal.application.TranslationCoverageQueries;
import com.wikiaov.query.internal.application.TranslationCoverageView;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/translation-coverage")
public class TranslationCoverageAdminController implements TranslationCoverageAdminApi {
    private final TranslationCoverageQueries coverage;

    public TranslationCoverageAdminController(TranslationCoverageQueries coverage) {
        this.coverage = coverage;
    }

    @Override
    @GetMapping(version = "1")
    public TranslationCoverageView read(HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return coverage.coverage();
    }
}
