package com.wikiaov.item.internal.web;

import com.wikiaov.item.internal.slug.application.ItemSlugs;
import com.wikiaov.item.internal.slug.application.SetSlugCommand;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/items/{id}/slugs")
public class ItemSlugsController implements ItemSlugsApi {
    private final ItemSlugs slugs;

    public ItemSlugsController(ItemSlugs slugs) {
        this.slugs = slugs;
    }

    @Override
    @GetMapping(version = "1")
    public PublicSlugs.View read(@PathVariable UUID id, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return slugs.view(id);
    }

    @Override
    @PutMapping(path = "/{locale}", version = "1")
    public PublicSlugs.View change(@PathVariable UUID id, @PathVariable String locale,
            @RequestBody SetSlugCommand body) {
        return slugs.change(id, locale, body);
    }
}
