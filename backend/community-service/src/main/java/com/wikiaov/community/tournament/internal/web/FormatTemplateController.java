package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.QueryParameters;
import com.wikiaov.community.tournament.internal.formats.application.FormatTemplates;
import com.wikiaov.community.tournament.internal.formats.application.FormatTemplates.View;
import com.wikiaov.community.tournament.internal.formats.application.FormatTemplates.Write;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(path = ApiPaths.ADMIN + "/format-templates")
public class FormatTemplateController implements FormatTemplateApi {
    private final FormatTemplates templates;

    public FormatTemplateController(FormatTemplates templates) {
        this.templates = templates;
    }

    @Override
    @GetMapping(version = "1")
    public List<View> list(HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return templates.list();
    }

    @Override
    @PostMapping(version = "1")
    public View create(@RequestBody Write body) {
        return templates.create(body);
    }

    @Override
    @PutMapping(path = "/{id}", version = "1")
    public View update(@PathVariable UUID id, @RequestBody Write body) {
        return templates.update(id, body);
    }

    @Override
    @PostMapping(path = "/{id}/remove", version = "1")
    public ResponseEntity<Void> remove(@PathVariable UUID id) {
        templates.remove(id);
        return ResponseEntity.noContent().build();
    }
}
