package com.wikiaov.terminology.internal.web;

import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.QueryParameters;
import com.wikiaov.terminology.internal.slug.application.SetSlugCommand;
import com.wikiaov.terminology.internal.slug.application.TermSlugs;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/reference-terms/{referenceKey}/slugs")
public class TermSlugsController implements TermSlugsApi {
    private final TermSlugs slugs;

    public TermSlugsController(TermSlugs slugs) {
        this.slugs = slugs;
    }

    @Override
    @GetMapping(version = "1")
    public PublicSlugs.View read(@PathVariable String referenceKey, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return slugs.view(referenceKey);
    }

    @Override
    @PutMapping(path = "/{locale}", version = "1")
    public PublicSlugs.View change(@PathVariable String referenceKey, @PathVariable String locale,
            @RequestBody SetSlugCommand body) {
        return slugs.change(referenceKey, locale, body);
    }
}
