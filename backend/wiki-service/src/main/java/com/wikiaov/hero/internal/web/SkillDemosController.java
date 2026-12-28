package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.skilldemo.application.SaveSkillDemoCommand;
import com.wikiaov.hero.internal.skilldemo.application.SkillDemoView;
import com.wikiaov.hero.internal.skilldemo.application.SkillDemos;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PublicResponses;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;
import tools.jackson.databind.json.JsonMapper;

@RestController
public class SkillDemosController implements SkillDemosApi {
    private static final String ADMIN = ApiPaths.ADMIN + "/heroes/{heroId}/skill-demos";

    private final SkillDemos demos;
    private final JsonMapper json;

    public SkillDemosController(SkillDemos demos, JsonMapper json) {
        this.demos = demos;
        this.json = json;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/heroes/{heroId}/skill-demos", version = "1")
    public ResponseEntity<SkillDemoView.Public> published(@PathVariable UUID heroId, HttpServletRequest request,
            WebRequest web) {
        QueryParameters.requireOnly(request, Set.of());
        return PublicResponses.current(demos.published(heroId), web, json);
    }

    @Override
    @GetMapping(path = ADMIN, version = "1")
    public SkillDemoView.Admin admin(@PathVariable UUID heroId, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return demos.admin(heroId);
    }

    @Override
    @PutMapping(path = ADMIN + "/{demoKey}", version = "1")
    public SkillDemoView.Item save(@PathVariable UUID heroId, @PathVariable String demoKey,
            @RequestBody SaveSkillDemoCommand body) {
        return demos.save(heroId, demoKey, body);
    }

    @Override
    @DeleteMapping(path = ADMIN + "/{demoKey}", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable UUID heroId, @PathVariable String demoKey, @RequestParam long expectedVersion) {
        demos.remove(heroId, demoKey, expectedVersion);
    }
}
