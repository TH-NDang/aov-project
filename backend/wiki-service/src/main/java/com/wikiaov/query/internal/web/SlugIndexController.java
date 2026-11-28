package com.wikiaov.query.internal.web;

import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PublicResponses;
import com.wikiaov.platform.QueryParameters;
import com.wikiaov.query.internal.application.SlugIndex;
import com.wikiaov.query.internal.application.SlugIndexQueries;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.ServletWebRequest;
import tools.jackson.databind.json.JsonMapper;

@RestController
public class SlugIndexController implements SlugIndexApi {
    private final SlugIndexQueries slugs;
    private final JsonMapper json;

    public SlugIndexController(SlugIndexQueries slugs, JsonMapper json) {
        this.slugs = slugs;
        this.json = json;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/slugs", version = "1")
    public ResponseEntity<SlugIndex> index(HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return PublicResponses.current(slugs.index(), new ServletWebRequest(request), json);
    }
}
